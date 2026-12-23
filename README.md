# KABAW

KABAW supports farming decisions by bringing local weather forecasts, dated satellite observations and farmers' own field notes together. The initial design focuses on corn, cabbage, potatoes and carrots in Talakag, Bukidnon.

- **Today:** selected field, forecast, and practical planning prompts.
- **My Farm:** approximate field location and radius, crop, variety, planting date, growth stage, water access and observations.
- **Outlook:** seven-day Open-Meteo forecast and links to official PAGASA advisories.
- **Records:** saved satellite observations, history and reports.

The green and white workspace uses BoardUI-inspired components and offers a Bisaya option for the farmer guidance. Local records work without an account.

## Data interpretation

Sentinel-2 Level-2A imagery is processed through Google Earth Engine. Cloud, shadow and invalid pixels are masked. NDVI is calculated from near-infrared and red light and describes vegetation reflectance. NDWI is calculated from green and near-infrared light and can indicate exposed surface water. Values depend on land cover, crop stage, acquisition date and image quality. Field checks remain important before making decisions.

Open-Meteo supplies model forecasts. PAGASA advisories are linked separately. If satellite authentication or observations are unavailable, the app reports that status.

## Optional account backup

Create a Supabase project, apply the SQL migration under `supabase/migrations`, and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the frontend environment. The account menu supports email authentication and explicit backup and restore. The database restricts each private workspace to its authenticated owner.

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

### 2. Deploy the Frontend (Next.js) to Vercel
1. Log into [Vercel.com](https://vercel.com) and click **Add New Project**.
2. Import your GitHub repository.
3. Edit the **Root Directory** and set it to `frontend`.
4. In the **Environment Variables** section, add:
   * `NEXT_PUBLIC_API_URL` = The URL of your deployed backend (e.g., `https://kabaw-backend.onrender.com`)
5. Click **Deploy**.

## 🛠️ Local Development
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
