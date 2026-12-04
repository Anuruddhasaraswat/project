# AgriVision AI

An AI-powered bilingual agriculture management web application (B.Tech CSE – AIML Major Project).

## Project Folder Structure

```text
AgriVision-AI/
├── frontend/          # React + TypeScript + Vite + Tailwind CSS web app
│   ├── src/
│   │   ├── components/  # Modular UI views (Dashboard, Diagnostics, Forecast, Operations)
│   │   ├── api.ts       # Helper functions that call the FastAPI backend
│   │   ├── App.tsx      # Main application layout & navigation
│   │   └── index.css    # Botanical Editorial & Terracotta theme styles
│   └── vite.config.ts   # Proxies /api requests to http://127.0.0.1:8000
├── backend/           # Python FastAPI server
│   ├── main.py          # API endpoints (/api/health, /api/dashboard, /api/diagnostics/analyze, etc.)
│   ├── requirements.txt # Python package list
│   └── .venv/           # Python virtual environment
├── ai_models/         # Trained TensorFlow/Keras and Scikit-learn models (upcoming)
├── datasets/          # Crop leaf images, soil & weather datasets (upcoming)
├── docs/              # Architecture notes & project documentation
└── README.md          # This guide
```

## How Frontend & Backend Connect

1. The **FastAPI backend** runs on `http://127.0.0.1:8000` and exposes JSON endpoints starting with `/api/...` (such as `/api/health` and `/api/dashboard`).
2. The **React frontend** runs on `http://localhost:5173`.
3. In `frontend/vite.config.ts`, any request to `/api/...` is automatically forwarded (proxied) to `http://127.0.0.1:8000`, so the browser can talk to Python without CORS issues.

---

## How to Run the Application (Step-by-Step)

You need **two separate terminals** open at the same time: one for the backend and one for the frontend.

### Step 1: Start the Backend (FastAPI)

Open **Terminal 1** in PowerShell and run:

```powershell
cd e:\AgriVision-AI\backend
.\.venv\Scripts\uvicorn.exe main:app --reload --port 8000
```

When it is running, you will see: `Uvicorn running on http://127.0.0.1:8000`.

### Step 2: Start the Frontend (React + Vite)

Open **Terminal 2** in PowerShell and run:

```powershell
cd e:\AgriVision-AI\frontend
npm run dev
```

When it is running, you will see: `Local: http://localhost:5173/`.

---

## How to Test Everything Works

1. **Test the Backend directly**: Open `http://127.0.0.1:8000/api/health` in your browser. You should see `{"status":"ok","service":"AgriVision-AI",...}`.
2. **Explore API Docs**: Open `http://127.0.0.1:8000/docs` to see all FastAPI endpoints interactively (including `POST /predict` and `GET /api/disease-scans/model-status`).
3. **Test the Full Web App**: Open `http://localhost:5173` in your browser. The dashboard will load live data from the FastAPI backend.

---

## Plant Disease Model (Hugging Face)

AgriVision AI loads **`latentlogic1/plant-disease-classifier-tf`** (`plant_disease_model.keras` + `class_names.json`, 38 PlantVillage classes, input shape `(None, 224, 224, 3)`) once at backend startup via `huggingface_hub` and TensorFlow/Keras.

### Backend Environment Variables (`backend/.env`)

```env
MONGODB_URI=<your-mongodb-atlas-uri>
MONGODB_DB_NAME=agrivision_ai
JWT_SECRET_KEY=<your-jwt-secret>
OPENWEATHER_API_KEY=<your-openweather-api-key>
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Hugging Face Plant Disease Classifier (optional overrides)
HF_MODEL_REPO=latentlogic1/plant-disease-classifier-tf
HF_MODEL_FILENAME=plant_disease_model.keras
HF_CLASS_NAMES_FILENAME=class_names.json
# HF_TOKEN=<optional-hf-token-for-private-repos-or-higher-rate-limits>
```

### Install Dependencies Locally

```powershell
# Backend
cd e:\AgriVision-AI\backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# Frontend
cd e:\AgriVision-AI\frontend
npm install
```
