# AgriVision AI — System Architecture

## Folder Overview
- `frontend/`: React + TypeScript + Vite + Tailwind CSS user interface. Proxies `/api/*` requests to the FastAPI backend during development.
- `backend/`: Python FastAPI REST API (`main.py`) handling telemetry, leaf image spectral analysis, forecasting, irrigation control, and inventory.
- `ai_models/`: Directory reserved for trained TensorFlow/Keras (`.keras`/`.h5`) and Scikit-learn (`.joblib`/`.pkl`) models.
- `datasets/`: Directory reserved for raw and processed agricultural datasets (crop leaf images, soil NPK/pH records).
- `docs/`: Project documentation, architecture notes, and B.Tech report materials.

## Planned Integrations
- **Database**: MongoDB (for persistent field, diagnostic, and inventory storage)
- **AI/ML**: TensorFlow/Keras CNN for leaf disease classification & Scikit-learn for yield/soil prediction
- **Charts**: Recharts for interactive visualizations
- **Weather**: OpenWeather API for live local forecasts
- **Bilingual Support**: English + regional language toggle in the React UI
