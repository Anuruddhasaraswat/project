import json
import math
import os
from collections import defaultdict
from pathlib import Path
from typing import Dict, List, Tuple

import torch
import torch.nn as nn
import torch.optim as optim
from sklearn.model_selection import train_test_split
from torch.utils.data import DataLoader, Subset
from torchvision import models, transforms
from torchvision.datasets import ImageFolder


def stratified_split_indices(
    dataset: ImageFolder, val_fraction: float, seed: int, selected_indices: List[int]
) -> Tuple[List[int], List[int]]:
    targets = [dataset.samples[i][1] for i in selected_indices]
    train_idx, val_idx = train_test_split(
        selected_indices,
        test_size=val_fraction,
        random_state=seed,
        stratify=targets,
    )
    return train_idx, val_idx


def get_transforms(image_size: int = 300) -> Tuple[transforms.Compose, transforms.Compose]:
    train_tfms = transforms.Compose(
        [
            transforms.RandomResizedCrop(image_size, scale=(0.8, 1.0)),
            transforms.RandomHorizontalFlip(),
            transforms.RandomVerticalFlip(p=0.2),
            transforms.RandomRotation(25),
            transforms.ColorJitter(brightness=0.3, contrast=0.3, saturation=0.25, hue=0.05),
            transforms.RandomAutocontrast(),
            transforms.RandomPerspective(distortion_scale=0.2, p=0.3),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            transforms.RandomErasing(p=0.25, scale=(0.02, 0.12), ratio=(0.3, 3.3)),
        ]
    )
    val_tfms = transforms.Compose(
        [
            transforms.Resize(int(image_size * 1.1)),
            transforms.CenterCrop(image_size),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ]
    )
    return train_tfms, val_tfms


def build_model(num_classes: int) -> nn.Module:
    weights = models.EfficientNet_B3_Weights.IMAGENET1K_V1
    model = models.efficientnet_b3(weights=weights)
    in_features = model.classifier[1].in_features
    model.classifier[1] = nn.Linear(in_features, num_classes)
    return model


def accuracy(output: torch.Tensor, target: torch.Tensor) -> float:
    with torch.no_grad():
        preds = output.argmax(dim=1)
        correct = (preds == target).sum().item()
        return correct / target.size(0)


def train_one_epoch(
    model: nn.Module,
    loader: DataLoader,
    optimizer: optim.Optimizer,
    scaler: torch.cuda.amp.GradScaler,
    scheduler,
    device: torch.device,
    epoch: int,
) -> Tuple[float, float]:
    model.train()
    total_loss = 0.0
    total_acc = 0.0
    use_amp = device.type == "cuda"
    for step, (images, labels) in enumerate(loader):
        images = images.to(device, non_blocking=True)
        labels = labels.to(device, non_blocking=True)
        optimizer.zero_grad(set_to_none=True)
        with torch.cuda.amp.autocast(enabled=use_amp):
            logits = model(images)
            loss = nn.CrossEntropyLoss()(logits, labels)
        scaler.scale(loss).backward()
        scaler.step(optimizer)
        scaler.update()
        scheduler.step()
        total_loss += loss.item()
        total_acc += accuracy(logits, labels)
        if (step + 1) % 50 == 0:
            print(
                f"Epoch {epoch} | Step {step+1}/{len(loader)} "
                f"Loss {loss.item():.4f} Acc {total_acc/(step+1):.4f}"
            )
    return total_loss / len(loader), total_acc / len(loader)


def evaluate(model: nn.Module, loader: DataLoader, device: torch.device) -> Tuple[float, float]:
    model.eval()
    total_loss = 0.0
    total_acc = 0.0
    with torch.no_grad():
        for images, labels in loader:
            images = images.to(device, non_blocking=True)
            labels = labels.to(device, non_blocking=True)
            logits = model(images)
            loss = nn.CrossEntropyLoss()(logits, labels)
            total_loss += loss.item()
            total_acc += accuracy(logits, labels)
    return total_loss / len(loader), total_acc / len(loader)


def main():
    default_data_root = "/kaggle/input/plant-village-dataset/PlantVillageDataset/PlantVillage"
    data_root = Path(os.environ.get("PLANT_VILLAGE_DIR", default_data_root))
    assert data_root.exists(), f"Dataset path not found: {data_root}"

    output_dir = Path(
        os.environ.get(
            "OUTPUT_DIR",
            "/kaggle/working" if Path("/kaggle/working").exists() else str(Path(__file__).resolve().parent),
        )
    )
    output_dir.mkdir(parents=True, exist_ok=True)

    image_size = 300
    batch_size = 32
    num_workers = 4 if os.name != "nt" else 0
    epochs = int(os.environ.get("EPOCHS", "4"))
    lr = 3e-4
    weight_decay = 1e-4
    warmup_epochs = 1
    max_per_class = int(os.environ.get("MAX_PER_CLASS", "800"))
    if not torch.cuda.is_available():
        max_per_class = min(max_per_class, 300)
        epochs = min(epochs, 3)

    train_tfms, val_tfms = get_transforms(image_size=image_size)
    base_dataset = ImageFolder(root=str(data_root), transform=None)
    all_indices = list(range(len(base_dataset.samples)))
    if max_per_class > 0:
        counts = defaultdict(int)
        limited_indices = []
        for idx in all_indices:
            label = base_dataset.samples[idx][1]
            if counts[label] < max_per_class:
                limited_indices.append(idx)
                counts[label] += 1
        selected_indices = limited_indices
    else:
        selected_indices = all_indices

    train_idx, val_idx = stratified_split_indices(
        base_dataset, val_fraction=0.1, seed=42, selected_indices=selected_indices
    )

    train_dataset = ImageFolder(root=str(data_root), transform=train_tfms)
    val_dataset = ImageFolder(root=str(data_root), transform=val_tfms)

    train_subset = Subset(train_dataset, train_idx)
    val_subset = Subset(val_dataset, val_idx)

    pin_mem = torch.cuda.is_available()
    train_loader = DataLoader(
        train_subset,
        batch_size=batch_size,
        shuffle=True,
        num_workers=num_workers,
        pin_memory=pin_mem,
        drop_last=True,
    )
    val_loader = DataLoader(
        val_subset,
        batch_size=batch_size,
        shuffle=False,
        num_workers=num_workers,
        pin_memory=pin_mem,
    )

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    if device.type == "cuda":
        torch.backends.cudnn.benchmark = True

    model = build_model(num_classes=len(train_dataset.classes)).to(device)

    optimizer = optim.AdamW(model.parameters(), lr=lr, weight_decay=weight_decay)
    total_steps = epochs * len(train_loader)
    warmup_steps = warmup_epochs * len(train_loader)

    def lr_lambda(step: int):
        if step < warmup_steps:
            return float(step + 1) / max(1, warmup_steps)
        progress = (step - warmup_steps) / max(1, total_steps - warmup_steps)
        return 0.5 * (1 + math.cos(math.pi * progress))

    scheduler = optim.lr_scheduler.LambdaLR(optimizer, lr_lambda=lr_lambda)
    scaler = torch.cuda.amp.GradScaler(enabled=device.type == "cuda")

    best_acc = 0.0
    best_path = output_dir / "plant_disease_effb3.pth"
    for epoch in range(1, epochs + 1):
        train_loss, train_acc = train_one_epoch(
            model, train_loader, optimizer, scaler, scheduler, device, epoch
        )
        val_loss, val_acc = evaluate(model, val_loader, device)
        print(
            f"[Epoch {epoch}/{epochs}] "
            f"train_loss={train_loss:.4f} train_acc={train_acc:.4f} "
            f"val_loss={val_loss:.4f} val_acc={val_acc:.4f}"
        )
        if val_acc > best_acc:
            best_acc = val_acc
            torch.save(
                {
                    "model_state": model.state_dict(),
                    "classes": train_dataset.classes,
                    "image_size": image_size,
                },
                best_path,
            )
            print(f"Saved new best model to {best_path} (val_acc={val_acc:.4f})")

    class_to_idx: Dict[str, int] = train_dataset.class_to_idx
    meta = {
        "classes": train_dataset.classes,
        "class_to_idx": class_to_idx,
        "image_size": image_size,
        "best_val_acc": best_acc,
        "epochs": epochs,
        "max_per_class": max_per_class,
    }
    with open(output_dir / "plant_disease_meta.json", "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print("Training complete.")


if __name__ == "__main__":
    main()
