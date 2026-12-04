"""
AgriVision AI — Crop Recommendation Model Training & Evaluation
Trains a Scikit-learn RandomForestClassifier on datasets/crop_recommendation.csv
with a stratified 80/20 train/test split and saves model + evaluation report.
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

import joblib
import matplotlib.pyplot as plt
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split

FEATURE_COLS = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]


def load_csv_dataset(csv_path: Path) -> tuple[np.ndarray, np.ndarray]:
    X_rows: list[list[float]] = []
    y_rows: list[str] = []
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            X_rows.append([float(row[col]) for col in FEATURE_COLS])
            y_rows.append(row["label"].strip())
    return np.array(X_rows, dtype=np.float64), np.array(y_rows)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train Crop Recommendation RandomForest model.")
    parser.add_argument(
        "--csv-path",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "datasets" / "crop_recommendation.csv",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path(__file__).resolve().parent,
    )
    args = parser.parse_args()

    X, y = load_csv_dataset(args.csv_path)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=42
    )

    clf = RandomForestClassifier(
        n_estimators=200,
        random_state=42,
        n_jobs=-1,
    )
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)
    acc = float(accuracy_score(y_test, y_pred))
    classes = sorted(list(clf.classes_))

    report_text = classification_report(y_test, y_pred, digits=4)
    report_dict = classification_report(y_test, y_pred, output_dict=True)
    cm = confusion_matrix(y_test, y_pred, labels=classes)

    args.output_dir.mkdir(parents=True, exist_ok=True)
    model_path = args.output_dir / "crop_recommendation_rf.joblib"
    joblib.dump({"model": clf, "features": FEATURE_COLS, "classes": classes}, model_path)

    (args.output_dir / "crop_classification_report.txt").write_text(report_text, encoding="utf-8")
    (args.output_dir / "crop_evaluation_report.json").write_text(
        json.dumps(
            {
                "test_accuracy": acc,
                "train_samples": len(X_train),
                "test_samples": len(X_test),
                "num_classes": len(classes),
                "classes": classes,
                "classification_report": report_dict,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    fig, ax = plt.subplots(figsize=(10, 8))
    im = ax.imshow(cm, interpolation="nearest", cmap="Greens")
    ax.figure.colorbar(im, ax=ax)
    ax.set(
        xticks=np.arange(len(classes)),
        yticks=np.arange(len(classes)),
        xticklabels=classes,
        yticklabels=classes,
        ylabel="True Crop",
        xlabel="Predicted Crop",
        title=f"Crop Recommendation Confusion Matrix (Acc: {acc:.2%})",
    )
    plt.setp(ax.get_xticklabels(), rotation=45, ha="right", fontsize=8)
    plt.setp(ax.get_yticklabels(), fontsize=8)
    fig.tight_layout()
    fig.savefig(args.output_dir / "crop_confusion_matrix.png", dpi=180)
    plt.close(fig)

    print(f"Trained RandomForestClassifier on {len(X_train)} rows, tested on {len(X_test)} rows.")
    print(f"Test Accuracy: {acc:.4f}")
    print(f"Saved model to {model_path}")


if __name__ == "__main__":
    main()
