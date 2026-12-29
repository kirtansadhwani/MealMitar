# MealMitar — Surplus Food Redistribution Platform

A location-aware, multi-role web platform built for the **Hyderabad, Sindh** pilot to coordinate edible surplus food redistribution between donors, individual recipients, verified NGOs/shelters, community volunteers, and administrators.

## Tech Stack
- **Frontend (`/frontend`):** React 18 (Vite), Bootstrap 5, Bootstrap Icons, Leaflet.js + OpenStreetMap + Nominatim (100% free geocoding & reverse geocoding)
- **Backend (`/backend`):** Python 3.x, Flask REST API (`/api/v1/*`), SQLAlchemy 2.x, Flask-Migrate, Flask-JWT-Extended, Flask-Bcrypt, APScheduler
- **Database:** MySQL 8 (InnoDB, 3NF normalized schema, ACID `SELECT ... FOR UPDATE` claim locking)

---

## Prerequisites (Windows)
Install the following if not yet present on your machine:
```powershell
winget install -e --id Python.Python.3.12
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Oracle.MySQL
```
*(Restart your terminal after installation so `python`, `node`, `npm`, and `mysql` are on `PATH`.)*

---

## 1. MySQL Setup
Create the database and normalized 3NF tables:
```powershell
mysql -u root -p < backend\schema.sql
```

## 2. Backend Setup (Flask REST API)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```
Update `DATABASE_URL`, `SECRET_KEY`, and `JWT_SECRET_KEY` in `backend\.env`, then seed default food categories, Admin account, and Hyderabad sample listings:
```powershell
$env:FLASK_APP = "run.py"
flask seed
python run.py
```
The API will run at `http://127.0.0.1:5000` (health check: `GET /api/v1/health`).

## 3. Frontend Setup (React + Vite)
In a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 4. Seeded Demo Accounts (Hyderabad Pilot)
| Role | Email | Password | Notes |
|---|---|---|---|
| **Administrator** | `admin@mealmitar.org` | `Admin@1234` | NGO verification, moderation, analytics |
| **Donor (Commercial)** | `donor@mealmitar.org` | `Donor@1234` | Sindh Spice Kitchen & Bakery (Latifabad) |
| **Individual Recipient** | `recipient@mealmitar.org` | `Recipient@1234` | Individual limits (`< 20` servings, max 2 active holds) |
| **Verified NGO** | `ngo@mealmitar.org` | `Ngo@1234` | Hyderabad Hope Shelter (bulk claims unlocked) |
| **Volunteer** | `volunteer@mealmitar.org` | `Volunteer@1234` | Local pickup handoff coordination |

---

## 5. Running Automated Tests (`pytest`)
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest -v
```
To run the concurrency claim-locking test directly against MySQL instead of in-memory SQLite:
```powershell
$env:TEST_DATABASE_URL = "mysql+pymysql://root:your_password@127.0.0.1:3306/mealmitar_test?charset=utf8mb4"
pytest -v
```
