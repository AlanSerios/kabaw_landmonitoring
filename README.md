# KABAW

KABAW supports farming decisions by bringing local weather forecasts, dated satellite observations and farmers' own field notes together. The initial design focuses on corn, cabbage, potatoes and carrots in Talakag, Bukidnon.

**Current release** 0.2.0, Build 2. See [release notes](CHANGELOG.md) for the changes.

- **Today** shows the selected field, local weather and dated satellite readings.
- **My Farm** keeps crop details, field notes and saved fields together.
- **Map** lets farmers place a pin or draw a field boundary and request satellite observations.
- **Settings** contains language, appearance, reminders and scan radius preferences.

The green and white workspace uses BoardUI-inspired components and offers a Bisaya option for the farmer guidance. Local records work without an account.

## Data interpretation

Sentinel-2 Level-2A imagery is processed through Google Earth Engine. Cloud, shadow and invalid pixels are masked. NDVI is calculated from near-infrared and red light and describes vegetation reflectance. NDWI is calculated from green and near-infrared light and can indicate exposed surface water. Values depend on land cover, crop stage, acquisition date and image quality. Field checks remain important before making decisions.

Open-Meteo supplies model forecasts. PAGASA advisories are linked separately. If satellite authentication or observations are unavailable, the app reports that status.

## Accounts and storage

The KABAW API stores accounts and workspaces in SQLite. Set `KABAW_ACCOUNT_DB_PATH` to choose a persistent database location. Keep the database and its journal files private. Account recovery uses a four-digit PIN, and the API limits repeated login and recovery attempts. Use HTTPS when hosting the API.

The optional Supabase backup controls require a Supabase project, the SQL migration under `supabase/migrations`, and `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the frontend environment.

## Experimental prediction research

The backend includes `export_satellite_series.py` to export monthly satellite readings and coverage for a selected area. `research_forecast.py` evaluates TimesFM against persistence and seasonal baselines over six observed holdout months. Install optional dependencies from `requirements-research.txt` to run the experiment. The model uses historical satellite-index values; integrated weather covariates and crop-specific validation are future research.

## 💻 Tech Stack
* **Frontend:** Next.js (React), Tailwind CSS, Framer Motion, Leaflet Maps
* **Backend:** Python, FastAPI, Uvicorn
* **Data Engine:** Google Earth Engine API
* **Geolocation:** OpenStreetMap Nominatim API

---

## 🚀 Deployment Guide
Since this project has two distinct parts, here is the standard production workflow:

### 1. Deploy the Backend (FastAPI) to Render / Railway
Vercel is optimized for Next.js. For a heavy Python data-science backend like FastAPI + Earth Engine, a platform like [Render.com](https://render.com) or [Railway.app](https://railway.app) is the best free option.
1. Connect your GitHub repo and set the Root Directory to `backend`.
2. Set the Start Command to: `uvicorn main:app --host 0.0.0.0 --port 10000`
3. **CRITICAL (Earth Engine Auth):** Create an environment variable named `GOOGLE_CREDENTIALS_JSON` and paste the entire contents of your Google Service Account JSON file as the value.
4. Attach persistent storage for the SQLite account database and set `KABAW_ACCOUNT_DB_PATH` to a file on that volume.

### 2. Deploy the Frontend (Next.js) to Vercel
1. Log into [Vercel.com](https://vercel.com) and click **Add New Project**.
2. Import your GitHub repository.
3. Edit the **Root Directory** and set it to `frontend`.
4. In the **Environment Variables** section, add:
   * `NEXT_PUBLIC_API_URL` = The URL of your deployed backend (e.g., `https://kabaw-backend.onrender.com`)
5. Click **Deploy**.

## 🛠️ Local Development
On Windows, install the dependencies below and double-click `start.bat` from the repository folder. It prepares the production web build when needed and opens KABAW at `http://127.0.0.1:3000`. Run `start.bat --rebuild` after changing the frontend source to refresh the production build.

### Frontend
```bash
cd frontend
npm install
npm run dev # Runs on http://localhost:3000
```
### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload # Runs on http://localhost:8000
```
