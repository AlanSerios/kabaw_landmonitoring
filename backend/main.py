import os
import re
import json
import hmac
import hashlib
import secrets
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from typing import Any, Iterator
import ee
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware

# 1. Initialize the App
app = FastAPI(title="KABAW Space Mission Control", version="0.2.0")

# Allow the frontend to talk to this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 2. Authenticate with Google Earth Engine
# We point to the JSON key you just downloaded so the satellite knows who we are.
KEY_PATH = r"c:\Users\Alan Serios\OneDrive - Department of Education\Desktop\Kabaw_AirMonitoring_System\service-account.json.json"

USE_DUMMY_DATA = False

def initialize_satellite():
    global USE_DUMMY_DATA
    from google.oauth2 import service_account
    try:
        if os.environ.get("GOOGLE_CREDENTIALS_JSON"):
            import json
            creds_dict = json.loads(os.environ.get("GOOGLE_CREDENTIALS_JSON"))
            credentials = service_account.Credentials.from_service_account_info(
                creds_dict, scopes=['https://www.googleapis.com/auth/earthengine']
            )
            ee.Initialize(credentials)
            print("Satellite connection established via ENV JSON!")
        elif os.path.exists(KEY_PATH):
            os.environ['GOOGLE_APPLICATION_CREDENTIALS'] = KEY_PATH
            credentials = service_account.Credentials.from_service_account_file(
                KEY_PATH, scopes=['https://www.googleapis.com/auth/earthengine']
            )
            ee.Initialize(credentials)
            print("Satellite connection established via local file!")
        else:
            # Try default authentication
            ee.Initialize()
            print("Satellite connection established with default credentials!")
    except Exception as e:
        print(f"Satellite authentication unavailable: {e}")
        USE_DUMMY_DATA = True

# Run the connection when the server starts
initialize_satellite()

# Define what data the frontend will send us
class FieldPoint(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class Coordinates(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    radius: int = Field(default=25, ge=10, le=250)
    index_type: str = "NDVI"
    timeframe: str = "days"
    boundary: list[FieldPoint] | None = Field(default=None, min_length=3, max_length=50)

@app.get("/")
def read_root():
    return {"status": "Mission Control Online", "version": "0.2.0", "build": 2}


# ---------------------------------------------------------------------------
# Farmer Account, Password & 4-Digit Recovery PIN Authentication (SQLite)
# ---------------------------------------------------------------------------
DB_PATH = os.environ.get("KABAW_ACCOUNT_DB_PATH") or os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "kabaw_accounts.db"
)
PBKDF2_ITERATIONS = 120_000
AUTH_ATTEMPT_LIMIT = 5
AUTH_ATTEMPT_WINDOW_SECONDS = 15 * 60
SESSION_LIFETIME = timedelta(days=30)


@contextmanager
def _db_conn() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    try:
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        with conn:
            yield conn
    finally:
        conn.close()


def _init_auth_db() -> None:
    with _db_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS farmer_accounts (
                identifier TEXT PRIMARY KEY,
                display_name TEXT NOT NULL,
                pw_salt TEXT NOT NULL,
                pw_hash TEXT NOT NULL,
                pin_salt TEXT NOT NULL,
                pin_hash TEXT NOT NULL,
                workspace_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS farmer_sessions (
                token TEXT PRIMARY KEY,
                identifier TEXT NOT NULL REFERENCES farmer_accounts(identifier) ON DELETE CASCADE,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS auth_attempts (
                identifier TEXT NOT NULL,
                action TEXT NOT NULL,
                failures INTEGER NOT NULL,
                window_start INTEGER NOT NULL,
                PRIMARY KEY (identifier, action)
            )
            """
        )


_init_auth_db()


def _normalize_id(raw: str) -> str:
    cleaned = raw.strip().lower()
    if len(cleaned) < 3 or len(cleaned) > 120:
        raise HTTPException(status_code=422, detail="Enter an email or username (at least 3 characters).")
    return cleaned


def _hash_secret(secret: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac("sha256", secret.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return salt.hex(), derived.hex()


def _verify_secret(secret: str, salt_hex: str, expected_hex: str) -> bool:
    _, candidate_hex = _hash_secret(secret, salt_hex)
    return hmac.compare_digest(candidate_hex, expected_hex)


def _issue_session(conn: sqlite3.Connection, identifier: str) -> str:
    token = secrets.token_urlsafe(32)
    conn.execute(
        "INSERT INTO farmer_sessions (token, identifier, created_at) VALUES (?, ?, ?)",
        (token, identifier, datetime.now(timezone.utc).isoformat()),
    )
    return token


def _require_session_identifier(conn: sqlite3.Connection, authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication token required.")
    token = authorization[7:].strip()
    row = conn.execute(
        "SELECT identifier, created_at FROM farmer_sessions WHERE token = ?", (token,)
    ).fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    try:
        created = datetime.fromisoformat(row["created_at"])
        if datetime.now(timezone.utc) - created > SESSION_LIFETIME:
            raise ValueError("Expired session")
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    return str(row["identifier"])


def _begin_auth_attempt(conn: sqlite3.Connection, identifier: str, action: str) -> None:
    # Serialize attempts for an account so concurrent requests cannot bypass the limit.
    conn.execute("BEGIN IMMEDIATE")
    row = conn.execute(
        "SELECT failures, window_start FROM auth_attempts WHERE identifier = ? AND action = ?",
        (identifier, action),
    ).fetchone()
    if not row:
        return
    remaining = AUTH_ATTEMPT_WINDOW_SECONDS - (int(time.time()) - row["window_start"])
    if remaining <= 0:
        conn.execute("DELETE FROM auth_attempts WHERE identifier = ? AND action = ?", (identifier, action))
    elif row["failures"] >= AUTH_ATTEMPT_LIMIT:
        raise HTTPException(
            status_code=429,
            detail="Too many attempts. Please try again in 15 minutes.",
            headers={"Retry-After": str(remaining)},
        )


def _record_auth_failure(conn: sqlite3.Connection, identifier: str, action: str) -> None:
    conn.execute(
        """
        INSERT INTO auth_attempts (identifier, action, failures, window_start) VALUES (?, ?, 1, ?)
        ON CONFLICT(identifier, action) DO UPDATE SET failures = failures + 1
        """,
        (identifier, action, int(time.time())),
    )
    # Preserve the failed attempt when the endpoint raises an HTTP exception.
    conn.commit()


def _clear_auth_failures(conn: sqlite3.Connection, identifier: str, action: str) -> None:
    conn.execute("DELETE FROM auth_attempts WHERE identifier = ? AND action = ?", (identifier, action))


class CheckIdentifierPayload(BaseModel):
    identifier: str


class RegisterPayload(BaseModel):
    identifier: str
    name: str = Field(min_length=1, max_length=60)
    password: str = Field(min_length=6, max_length=128)
    pin: str = Field(min_length=4, max_length=4)
    workspace: dict[str, Any] = Field(default_factory=dict)


class LoginPayload(BaseModel):
    identifier: str
    password: str = Field(min_length=1, max_length=128)


class ResetPasswordPayload(BaseModel):
    identifier: str
    pin: str = Field(min_length=4, max_length=4)
    new_password: str = Field(min_length=6, max_length=128)


class WorkspaceSyncPayload(BaseModel):
    name: str | None = None
    workspace: dict[str, Any]


class UpdatePinPayload(BaseModel):
    password: str = Field(min_length=1, max_length=128)
    new_pin: str = Field(min_length=4, max_length=4)


@app.post("/api/auth/check-identifier")
def check_identifier(payload: CheckIdentifierPayload):
    ident = _normalize_id(payload.identifier)
    with _db_conn() as conn:
        exists = conn.execute(
            "SELECT 1 FROM farmer_accounts WHERE identifier = ?", (ident,)
        ).fetchone()
    return {"available": exists is None, "identifier": ident}


@app.post("/api/auth/register")
def register_account(payload: RegisterPayload):
    ident = _normalize_id(payload.identifier)
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="Please enter your name.")
    if not re.fullmatch(r"\d{4}", payload.pin):
        raise HTTPException(status_code=422, detail="Recovery PIN must be exactly 4 digits.")

    pw_salt, pw_hash = _hash_secret(payload.password)
    pin_salt, pin_hash = _hash_secret(payload.pin)
    now_iso = datetime.now(timezone.utc).isoformat()

    with _db_conn() as conn:
        existing = conn.execute(
            "SELECT 1 FROM farmer_accounts WHERE identifier = ?", (ident,)
        ).fetchone()
        if existing:
            raise HTTPException(
                status_code=409,
                detail="An account with that email or username already exists. Sign in instead.",
            )
        conn.execute(
            """
            INSERT INTO farmer_accounts (
                identifier, display_name, pw_salt, pw_hash, pin_salt, pin_hash,
                workspace_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                ident,
                name,
                pw_salt,
                pw_hash,
                pin_salt,
                pin_hash,
                json.dumps(payload.workspace),
                now_iso,
                now_iso,
            ),
        )
        token = _issue_session(conn, ident)

    return {"token": token, "account": {"identifier": ident, "name": name}}


@app.post("/api/auth/login")
def login_account(payload: LoginPayload):
    ident = _normalize_id(payload.identifier)
    with _db_conn() as conn:
        _begin_auth_attempt(conn, ident, "login")
        row = conn.execute(
            "SELECT * FROM farmer_accounts WHERE identifier = ?", (ident,)
        ).fetchone()
        if not row or not _verify_secret(payload.password, row["pw_salt"], row["pw_hash"]):
            _record_auth_failure(conn, ident, "login")
            raise HTTPException(status_code=401, detail="Incorrect email/username or password.")
        _clear_auth_failures(conn, ident, "login")
        token = _issue_session(conn, ident)
        try:
            workspace = json.loads(row["workspace_json"] or "{}")
        except Exception:
            workspace = {}
        return {
            "token": token,
            "account": {"identifier": ident, "name": row["display_name"]},
            "workspace": workspace,
        }


@app.post("/api/auth/reset-password")
def reset_password_with_pin(payload: ResetPasswordPayload):
    ident = _normalize_id(payload.identifier)
    if not re.fullmatch(r"\d{4}", payload.pin):
        raise HTTPException(status_code=422, detail="Recovery PIN must be 4 digits.")
    with _db_conn() as conn:
        _begin_auth_attempt(conn, ident, "reset")
        row = conn.execute(
            "SELECT * FROM farmer_accounts WHERE identifier = ?", (ident,)
        ).fetchone()
        if not row or not _verify_secret(payload.pin, row["pin_salt"], row["pin_hash"]):
            _record_auth_failure(conn, ident, "reset")
            raise HTTPException(
                status_code=401, detail="Incorrect email/username or 4-digit recovery PIN."
            )
        _clear_auth_failures(conn, ident, "reset")
        pw_salt, pw_hash = _hash_secret(payload.new_password)
        now_iso = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE farmer_accounts SET pw_salt = ?, pw_hash = ?, updated_at = ? WHERE identifier = ?",
            (pw_salt, pw_hash, now_iso, ident),
        )
        conn.execute("DELETE FROM farmer_sessions WHERE identifier = ?", (ident,))
        token = _issue_session(conn, ident)
        try:
            workspace = json.loads(row["workspace_json"] or "{}")
        except Exception:
            workspace = {}
        return {
            "token": token,
            "account": {"identifier": ident, "name": row["display_name"]},
            "workspace": workspace,
        }


@app.put("/api/auth/workspace")
def save_account_workspace(
    payload: WorkspaceSyncPayload, authorization: str | None = Header(default=None)
):
    with _db_conn() as conn:
        ident = _require_session_identifier(conn, authorization)
        now_iso = datetime.now(timezone.utc).isoformat()
        if payload.name and payload.name.strip():
            conn.execute(
                "UPDATE farmer_accounts SET display_name = ?, workspace_json = ?, updated_at = ? WHERE identifier = ?",
                (payload.name.strip(), json.dumps(payload.workspace), now_iso, ident),
            )
        else:
            conn.execute(
                "UPDATE farmer_accounts SET workspace_json = ?, updated_at = ? WHERE identifier = ?",
                (json.dumps(payload.workspace), now_iso, ident),
            )
    return {"status": "saved"}


@app.post("/api/auth/update-pin")
def update_recovery_pin(
    payload: UpdatePinPayload, authorization: str | None = Header(default=None)
):
    if not re.fullmatch(r"\d{4}", payload.new_pin):
        raise HTTPException(status_code=422, detail="Recovery PIN must be exactly 4 digits.")
    with _db_conn() as conn:
        ident = _require_session_identifier(conn, authorization)
        row = conn.execute(
            "SELECT pw_salt, pw_hash FROM farmer_accounts WHERE identifier = ?", (ident,)
        ).fetchone()
        if not row or not _verify_secret(payload.password, row["pw_salt"], row["pw_hash"]):
            raise HTTPException(status_code=401, detail="Current password is incorrect.")
        pin_salt, pin_hash = _hash_secret(payload.new_pin)
        conn.execute(
            "UPDATE farmer_accounts SET pin_salt = ?, pin_hash = ?, updated_at = ? WHERE identifier = ?",
            (pin_salt, pin_hash, datetime.now(timezone.utc).isoformat(), ident),
        )
    return {"status": "pin_updated"}

# 3. The Orbital Math Endpoint
@app.post("/api/analyze")
def analyze_crop_health(coords: Coordinates):
    global USE_DUMMY_DATA
    
    if USE_DUMMY_DATA:
        raise HTTPException(status_code=503, detail="Satellite observations are unavailable. Earth Engine authentication is required.")

    try:
        # Step A: Target the Location
        point = ee.Geometry.Point([coords.lng, coords.lat])
        
        # Step B: Draw a Box (NxNm)
        region = point.buffer(coords.radius)
        if coords.boundary:
            from shapely.geometry import Polygon

            vertices = [(vertex.lng, vertex.lat) for vertex in coords.boundary]
            outline = Polygon(vertices)
            min_x, min_y, max_x, max_y = outline.bounds
            if not outline.is_valid or outline.area <= 5e-13:
                raise HTTPException(status_code=422, detail="Draw a field with at least three corners and no crossing edges.")
            if max_x - min_x > 0.05 or max_y - min_y > 0.05:
                raise HTTPException(status_code=422, detail="The boundary is too large. Draw around a single field.")
            region = ee.Geometry.Polygon([vertices + [vertices[0]]], geodesic=False)
        
        # Step C: Search the Archives
        from datetime import datetime, timedelta
        import calendar
        
        periods = []
        now = datetime.now()
        
        # Months (Last 12 rolling months)
        for i in range(12):
            month_val = now.month - (11 - i)
            year_val = now.year
            while month_val <= 0:
                month_val += 12
                year_val -= 1
                
            start_date = f"{year_val}-{month_val:02d}-01"
            _, last_day = calendar.monthrange(year_val, month_val)
            end_date = (datetime(year_val, month_val, last_day) + timedelta(days=1)).strftime('%Y-%m-%d')
            periods.append({ 'tf': 'months', 'start': start_date, 'end': end_date })
            
        # Years (last 12 years)
        for i in range(12):
            y_i = now.year - 11 + i
            periods.append({ 'tf': 'years', 'start': f"{y_i}-01-01", 'end': f"{y_i + 1}-01-01" })

        ee_periods = ee.List(periods)
        
        def mask_and_indices(img):
            img = ee.Image(img)
            scl = img.select('SCL')
            # Remove cloud, shadow, snow and invalid surface pixels.
            clear = scl.remap([4, 5, 6], [1, 1, 1], 0).eq(1)
            img = img.updateMask(clear)
            return img.addBands([
                img.normalizedDifference(['B8', 'B4']).rename('NDVI'),
                img.normalizedDifference(['B3', 'B8']).rename('NDWI'),
            ])

        def process_period(p):
            p = ee.Dictionary(p)
            tf = p.getString('tf')
            start_date = p.getString('start')
            end_date = p.getString('end')
            
            # Surface reflectance is comparable across the observation series.
            col = (ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
                   .filterBounds(region)
                   .filterDate(start_date, end_date)
                   .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30)))
                   
            col_with_indices = col.map(mask_and_indices)
            count = col_with_indices.size()
            
            # Avoid Dictionary.get() key errors by returning the raw dictionary
            return ee.Feature(ee.Algorithms.If(
                count.gt(0),
                ee.Feature(None, {
                    'tf': tf,
                    'date': start_date,
                    'stats': col_with_indices.select(['NDVI', 'NDWI']).mean().reduceRegion(
                        reducer=ee.Reducer.mean(),
                        geometry=region,
                        scale=20,
                        maxPixels=1e9
                    )
                }),
                ee.Feature(None, {
                    'tf': tf,
                    'date': start_date,
                    'stats': ee.Dictionary({})
                })
            ))
            
        # Days (Last 12 valid satellite passes)
        days_col = (ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
               .filterBounds(region)
               .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
               .sort('system:time_start', False)
               .limit(12))
               
        def extract_img_stats(img):
            img = ee.Image(img)
            date = ee.Date(img.get('system:time_start')).format('YYYY-MM-dd')
            img_with_indices = mask_and_indices(img)
            
            stats = img_with_indices.select(['NDVI', 'NDWI']).reduceRegion(
                reducer=ee.Reducer.mean(),
                geometry=region,
                scale=20,
                maxPixels=1e9
            )
            clear_fraction = img_with_indices.select('NDVI').mask().unmask(0, False).reduceRegion(
                reducer=ee.Reducer.mean(), geometry=region, scale=10, maxPixels=1e9
            ).get('NDVI')
            return ee.Feature(None, {
                'clear_fraction': clear_fraction,
                'tf': 'days',
                'date': date,
                'stats': stats
            })
            
        days_features = days_col.map(extract_img_stats)
        period_features = ee.FeatureCollection(ee_periods.map(process_period))
        
        # Merge both collections so we execute everything in a single fast request
        history_features = days_features.merge(period_features).getInfo()
        
        history = { 'days': [], 'months': [], 'years': [] }
        if history_features and 'features' in history_features:
            for feat in history_features['features']:
                props = feat.get('properties', {})
                tf = props.get('tf')
                date = props.get('date')
                stats = props.get('stats', {})
                
                n_val = stats.get('NDVI')
                w_val = stats.get('NDWI')
                if tf == 'days' and (props.get('clear_fraction') or 0) < 0.5:
                    n_val, w_val = None, None
                
                if tf in history:
                    history[tf].append({
                        'date': date,
                        'ndvi': round(n_val, 3) if n_val is not None else None,
                        'ndwi': round(w_val, 3) if w_val is not None else None,
                        'clear_fraction': props.get('clear_fraction')
                    })
                    
        # 'days' are appended in descending order from the image collection limit, 
        # so reverse it to display chronologically (left to right)
        history['days'].reverse()
                
        # The latest score is the last VALID item in the 'months' or 'days' history
        valid_history = [h for h in history['days'] if h['ndvi'] is not None and (h.get('clear_fraction') or 0) >= 0.5]
        if not valid_history:
            valid_history = [h for h in history['months'] if h['ndvi'] is not None]
        if not valid_history:
            valid_history = [h for h in history['years'] if h['ndvi'] is not None]
        
        if not valid_history:
            raise HTTPException(status_code=404, detail="Could not calculate scores for this location in the given timeframe.")
            
        latest = valid_history[-1]
        
        # Step G: Send the result back to the frontend!
        return {
            "boundary": [vertex.model_dump() for vertex in coords.boundary] if coords.boundary else None,
            "lat": coords.lat,
            "lng": coords.lng,
            "ndvi_score": latest["ndvi"],
            "observation_date": latest["date"],
            "clear_fraction": latest.get("clear_fraction"),
            "observation_period": "days" if latest in history["days"] else "months" if latest in history["months"] else "years",
            "source": "Sentinel-2 L2A surface reflectance",
            "ndwi_score": latest["ndwi"],
            "history": history,
            "status": "success",
            "message": "Real satellite data retrieved successfully."
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
