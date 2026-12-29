# MealMitar — Surplus Food Redistribution Platform

**Connecting surplus food with people who need it.**

MealMitar is a location-aware, multi-role web platform built as a **BSCS Final Year Project (FYP)** at **SZABIST University, Hyderabad Campus**. Initially piloted for **Hyderabad, Sindh, Pakistan**, it coordinates the redistribution of edible surplus food between donors, individual recipients, administrator-verified NGOs/shelters, community volunteers, and platform administrators — aligned with **UN SDG 2 (Zero Hunger)** and **SDG 12 (Responsible Consumption and Production)**.

---

## 1. Problem Statement

Restaurants, bakeries, university canteens, wedding halls, community kitchens (temples, gurdwaras, mosques), and households regularly generate edible surplus food that spoils due to the absence of fast, localized coordination. Simultaneously, low-income families and welfare shelters in Hyderabad face daily food insecurity. Without a time-sensitive, location-aware redistribution workflow with verified handoffs and anti-double-claim safeguards, surplus meals go uncollected before their safe consumption window closes.

---

## 2. Project Objectives

- Reduce avoidable edible food waste through time-bound, location-aware digital redistribution.
- Connect commercial donors, community kitchens, and households with individual recipients and administrator-verified NGOs/shelters.
- Match nearby recipients with expiring food using Haversine proximity filtering and priority scoring.
- Prevent double claims and race conditions through ACID transactions and database row-level locking (`SELECT ... FOR UPDATE`).
- Ensure accountable doorstep handoffs via Dual-OTP (Pickup OTP + Delivery OTP) verification and optional volunteer coordination.
- Track completed donations transparently in meals rescued and estimated food waste diverted (`0.4 kg` per serving).

---

## 3. Implemented Features

### Core Platform Capabilities (Implemented)
- **Authentication & Role-Based Access Control (RBAC):**
  - JWT access and refresh token authentication (`Flask-JWT-Extended`), automatic frontend token refresh (`axios` interceptor), password hashing (`Flask-Bcrypt`), and server-side logout revocation (`jwt_blocklist`).
- **Surplus Food Listing Management & Automatic TTL Expiry:**
  - Donors can create, edit, and cancel listings with food categories, dietary types, quantity/servings, photo uploads (`/api/v1/listings/upload-photo`), pickup coordinates, instructions, and either `INSTANT` or `RECURRING` schedules.
  - Automatic expiry synchronization runs both lazily on requests and via a 60-second `APScheduler` background job (`ttl_service.py`) to expire overdue listings and reservation holds.
- **Location-Aware Discovery & Priority Matching:**
  - Interactive Leaflet.js + OpenStreetMap maps (`DiscoveryMap`, `LocationPickerMap`, `HandoffRouteMap`) with free OpenStreetMap Nominatim address search/reverse geocoding, browser geolocation, and Hyderabad area presets (Latifabad, Qasimabad, Saddar, Thandi Sarak / SZABIST Area, Hirabad, Citizen Colony).
  - SQL bounding-box pre-filtering, Haversine great-circle distance calculation, and a 0–100 priority score combining **45% proximity**, **35% perishability urgency**, and **20% recipient intake capacity fit**.
- **Concurrency-Safe Atomic Claiming & Business Rules:**
  - Claims lock target listings with `SELECT ... FOR UPDATE` inside a database transaction to prevent double booking.
  - Reservation holds default to **30 minutes** (capped at the listing's collection deadline).
  - Bulk listings (`>= 20` estimated servings) require an administrator-verified (`APPROVED`) NGO account.
  - Individual recipients are capped at **2 active holds** at a time.
- **Dual-OTP Handover Verification & Volunteer Coordination:**
  - Each claim generates a 6-digit **Pickup OTP** (Step 1: verified at donor doorstep) and a 6-digit **Delivery OTP** (Step 2: verified on receipt), with optional delivery photo proof upload (`/api/v1/claims/upload-proof`).
  - Claimants may request volunteer handoff, creating an `OPEN` volunteer task that volunteers can accept and advance through `ASSIGNED` → `PICKED_UP` → `DELIVERED` (or `CANCELLED`).
- **NGO Verification & Admin Governance Console:**
  - NGOs upload registration documents (`/api/v1/ngo/documents`) for admin review (`PENDING` → `APPROVED` / `REJECTED`).
  - Administrators verify NGOs, moderate listings, activate/suspend user accounts, and review audit logs (`/api/v1/admin/audit-logs`).
- **In-App Notifications & Impact Analytics:**
  - In-app notifications (`NotificationBell`, `/api/v1/notifications`) for claims, cancellations, volunteer updates, and completions.
  - Immutable `DonationRecord` entries power `/api/v1/impact/summary` and `/api/v1/impact/history`, reporting total donations, meals rescued, estimated waste diverted (`0.4 kg/serving`, rule `v1.0-0.4kg`), category breakdowns, and 14-day trends.
- **Public Community Portal:**
  - Dedicated pages for Landing (`/`), About (`/about`), Achievements (`/achievements`), Founding Partners (`/partners` — including signed consent letter PDF previews for **Radha Krishna ISKCON Center Hyderabad** and **Sri Guru Nanak Dev Ji Trust Darbar Sahib**, plus a partner onboarding form), Volunteer signup (`/volunteer`), Team (`/team`), and newsletter subscription.

---

## 4. User Roles

| Role | Access & Capabilities |
|---|---|
| **`DONOR`** | Publish, edit, and manage surplus food listings; upload food photos; view incoming claims and share Pickup OTP; review donation history. |
| **`RECIPIENT`** | Discover nearby non-bulk listings (`< 20` servings) on list/map views; hold up to 2 active reservations; request volunteer handoff; verify Delivery OTP. |
| **`NGO`** | Submit organization profile and verification documents; once `APPROVED` by an Admin, claim bulk surplus listings (`>= 20` servings) and manage shelter deliveries. |
| **`VOLUNTEER`** | Browse open local pickup/delivery tasks, accept assignments, view pickup-to-dropoff route maps, verify Pickup & Delivery OTPs, and upload optional proof photos. |
| **`ADMIN`** | Approve/reject NGO verification requests, moderate food listings, manage user account status, inspect audit logs, and monitor platform impact metrics. |

---

## 5. Technology Stack

### Frontend (`/frontend`)
| Package / Tool | Version / Role |
|---|---|
| React & React DOM | `^18.3.1` — SPA UI library |
| Vite | `^5.4.8` — Development server & production bundler |
| React Router DOM | `^6.26.2` — Client-side routing & role-protected routes |
| Bootstrap & Bootstrap Icons | `^5.3.3` / `^1.11.3` — Responsive layout & iconography |
| Axios | `^1.7.7` — HTTP client with JWT request & refresh interceptors |
| Leaflet.js | `^1.9.4` — Interactive maps with OpenStreetMap tiles & Nominatim geocoding |

### Backend (`/backend`)
| Package / Tool | Version / Role |
|---|---|
| Python | 3.x (tested with Python 3.12) |
| Flask | `3.0.3` — REST API server (`/api/v1/*`) |
| Flask-SQLAlchemy / SQLAlchemy | `3.1.1` / `2.0.35` — ORM & transactional row-level locking |
| Flask-Migrate | `4.0.7` — Schema migration support |
| Flask-JWT-Extended | `4.6.0` — Access/refresh JWTs & blocklist revocation |
| Flask-Bcrypt | `1.0.1` — Password hashing |
| Flask-CORS | `5.0.0` — Cross-origin resource sharing for `/api/*` |
| PyMySQL & cryptography | `1.1.1` / `43.0.1` — MySQL 8 database driver |
| APScheduler | `3.10.4` — 60-second background TTL expiry scheduler |
| python-dotenv | `1.0.1` — Environment configuration loading |
| Pytest | `8.3.3` — Automated backend test suite |

### Database
- **MySQL 8** (`mealmitar_db`, InnoDB engine, `utf8mb4` character set) defined in `backend/schema.sql`.
- **15 normalized (3NF) tables:** `users`, `donor_profiles`, `ngo_organizations`, `ngo_documents`, `food_categories`, `food_listings`, `claims`, `volunteer_tasks`, `donation_records`, `notifications`, `audit_logs`, `jwt_blocklist`, `partner_applications`, `volunteer_applications`, `newsletter_subscribers`.
- Automated tests default to in-memory SQLite (`sqlite:///:memory:`), with optional MySQL testing via `TEST_DATABASE_URL`.

---

## 6. System Architecture

MealMitar uses a three-tier client-server architecture:

1. **Presentation Layer (`frontend/`):** React 18 SPA served by Vite (`http://localhost:5173`), proxying `/api` requests to the Flask backend (`http://127.0.0.1:5000`) during local development.
2. **Application Layer (`backend/app/`):** Modular Flask application factory (`create_app`) organized into REST blueprints (`auth`, `listings`, `claims`, `volunteers`, `ngo`, `admin`, `notifications`, `impact`, `community`), RBAC middleware (`middleware/rbac.py`), domain services (`claim_service`, `matching_service`, `ttl_service`, `volunteer_service`, `impact_service`, `notification_service`, `audit_service`), and SQLAlchemy models.
3. **Data Layer (`MySQL 8`):** Normalized InnoDB tables enforcing referential integrity, unique active-claim locking, and auditability.

### Repository Structure
```text
MealMitar/
├── backend/
│   ├── app/
│   │   ├── blueprints/      # REST API route blueprints (/api/v1/*)
│   │   ├── middleware/      # Role-based access control decorators
│   │   ├── models/          # SQLAlchemy ORM models
│   │   ├── services/        # Matching, atomic claims, TTL, volunteer, impact, audit
│   │   ├── utils/           # UTC time utilities & input validators
│   │   ├── __init__.py      # Flask app factory, JWT callbacks, TTL scheduler
│   │   ├── cli.py           # `flask init-db` and `flask seed` commands
│   │   ├── config.py        # Config & TestingConfig classes
│   │   └── extensions.py    # Flask extensions initialization
│   ├── tests/               # Pytest automated test suite (5 test modules)
│   ├── uploads/ngo_docs/    # Private NGO document storage (.gitkeep tracked only)
│   ├── .env.example         # Environment configuration template
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── run.py               # Application entry point (port 5000)
│   └── schema.sql           # MySQL 8 3NF schema (mealmitar_db)
├── frontend/
│   ├── public/              # Static images, team assets, partner consent PDFs
│   ├── src/
│   │   ├── components/      # Modals, cards, layout, maps, notification bell
│   │   ├── context/         # AuthContext
│   │   ├── pages/           # Public, Donor, Discovery, NGO, Volunteer, Admin, Impact
│   │   ├── services/        # Axios API client & Nominatim geocoding helpers
│   │   ├── styles/          # Design tokens & global CSS
│   │   ├── utils/           # Expiry & formatting utilities
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── .gitignore
├── README.md
└── start_mealmitar.bat
```

### API Endpoint Overview (`/api/v1`)
- **Health:** `GET /api/v1/health`
- **Auth:** `/api/v1/auth/{register,login,refresh,logout,me,profile}`
- **Listings & Categories:** `/api/v1/categories`, `/api/v1/listings/{public,discover,mine,upload-photo,photos/<filename>,<id>}`
- **Claims & Handover:** `/api/v1/claims`, `/api/v1/claims/{mine,upload-proof,proofs/<filename>,<id>/cancel,<id>/verify-pickup,<id>/complete}`
- **Volunteer Tasks:** `/api/v1/volunteer/tasks/{open,mine,<id>/accept,<id>/status}`
- **NGO Verification:** `/api/v1/ngo/{status,profile,documents,documents/<id>}`
- **Admin:** `/api/v1/admin/{ngos,ngos/<id>/verify,listings,listings/<id>/moderate,users,users/<id>/status,audit-logs}`
- **Notifications & Impact:** `/api/v1/notifications`, `/api/v1/impact/{summary,history}`
- **Community:** `/api/v1/community/{partners,volunteers,newsletter}`

---

## 7. Installation & Setup

### Prerequisites
- **Python 3.12** (or Python 3.10+)
- **Node.js LTS** (includes `npm`)
- **MySQL 8**
- **Git**

On Windows, you can install prerequisites via `winget`:
```powershell
winget install -e --id Python.Python.3.12
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Oracle.MySQL
```
*(Restart your terminal after installation so `python`, `node`, `npm`, and `mysql` are available on `PATH`.)*

### 1. Clone the Repository
```bash
git clone https://github.com/kirtansadhwani/MealMitar.git
cd MealMitar
```

---

## 8. Environment Configuration

Copy the backend environment template and configure your local values:
```powershell
cd backend
copy .env.example .env
```

Edit `backend/.env` (never commit `.env` to Git):

| Variable | Default / Example | Description |
|---|---|---|
| `FLASK_ENV` | `development` | Flask runtime environment |
| `SECRET_KEY` | *(set strong random secret)* | Flask application secret key |
| `JWT_SECRET_KEY` | *(set strong random secret)* | Signing key for JWT access/refresh tokens |
| `JWT_ACCESS_TOKEN_MINUTES` | `60` | Access token lifetime (minutes) |
| `JWT_REFRESH_TOKEN_DAYS` | `7` | Refresh token lifetime (days) |
| `DATABASE_URL` | `mysql+pymysql://root:your_password@127.0.0.1:3306/mealmitar_db?charset=utf8mb4` | SQLAlchemy database connection string |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed frontend origins |
| `RESERVATION_HOLD_MINUTES` | `30` | Maximum claim reservation hold duration |
| `BULK_SERVINGS_THRESHOLD` | `20` | Minimum servings classified as bulk (verified NGO only) |
| `INDIVIDUAL_MAX_ACTIVE_CLAIMS` | `2` | Maximum active holds per individual recipient |
| `DEFAULT_SEARCH_RADIUS_KM` | `5.0` | Default discovery search radius |
| `MAX_SEARCH_RADIUS_KM` | `25.0` | Maximum allowed discovery radius |
| `NEARBY_ALERT_RADIUS_KM` | `5.0` | Proximity radius for nearby notifications |
| `KG_PER_SERVING` | `0.4` | Waste diversion estimation factor (`kg` per meal) |
| `CONVERSION_RULE_VERSION` | `v1.0-0.4kg` | Logged methodology version on donation records |
| `ENABLE_TTL_SCHEDULER` | `true` | Enable 60-second background expiry job |
| `UPLOAD_FOLDER` | `uploads/ngo_docs` | Local folder for uploaded NGO credentials |
| `MAX_CONTENT_LENGTH_MB` | `5` | Maximum upload file size (MB) |

**Optional Frontend Environment Variable:**
- `VITE_API_BASE_URL` (defaults to `/api/v1`, which Vite proxies to `http://127.0.0.1:5000` in development).

---

## 9. Database Setup & Seeding

1. Create the `mealmitar_db` database and all 15 normalized tables in MySQL 8:
```powershell
mysql -u root -p < backend\schema.sql
```

2. From `backend/` (with the virtual environment active), seed the default food categories, Admin account, Founding Partners, and Hyderabad sample listings:
```powershell
$env:FLASK_APP = "run.py"
flask seed
```
*(To seed only food categories and the Admin account without demo listings/accounts, run `flask seed --no-demo`. You can also ensure tables via `flask init-db`.)*

### Seeded Pilot Accounts (`flask seed`)
| Role | Email | Password | Details |
|---|---|---|---|
| **Administrator** | `admin@mealmitar.org` | `Admin@1234` | NGO verification, moderation, audit logs, analytics |
| **Founding Partner Donor 1** | `donor@mealmitar.org` | `Donor@1234` | Radha Krishna ISKCON Center Hyderabad (Hirabad) |
| **Founding Partner Donor 2** | `darbarsahib@mealmitar.org` | `Donor@1234` | Sri Guru Nanak Dev Ji Trust Darbar Sahib (Saddar) |
| **Individual Recipient** | `recipient@mealmitar.org` | `Recipient@1234` | Individual limits (`< 20` servings, max 2 active holds) |
| **Verified NGO** | `ngo@mealmitar.org` | `Ngo@1234` | Hyderabad Hope Shelter (bulk claims unlocked) |
| **Volunteer** | `volunteer@mealmitar.org` | `Volunteer@1234` | Local pickup & handoff coordination |

---

## 10. Running the Application

### Running the Backend (Flask REST API)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run.py
```
The API listens on `http://127.0.0.1:5000`. Verify with `GET http://127.0.0.1:5000/api/v1/health`.

### Running the Frontend (React + Vite)
Open a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. To create a production bundle, run `npm run build` (and preview with `npm run preview`).

---

## 11. Running Automated Tests (`pytest`)

Backend tests are located in `backend/tests/` (`test_auth.py`, `test_listings_and_ttl.py`, `test_matching_and_claims.py`, `test_volunteer_admin_impact.py`, `test_community_and_public.py`) and run against in-memory SQLite by default:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest -v
```

To run the test suite (including MySQL row-level claim locking) against a dedicated MySQL test database:
```powershell
$env:TEST_DATABASE_URL = "mysql+pymysql://root:your_password@127.0.0.1:3306/mealmitar_test?charset=utf8mb4"
pytest -v
```

---

## 12. Planned Future Enhancements

The following capabilities are **not yet implemented** and are planned as future iterations beyond the FYP pilot:

- Real-time WebSocket / browser push notifications and SMS/WhatsApp OTP delivery (currently in-app notifications are fetched over REST).
- Native mobile application (Android / iOS) for donors, recipients, and field volunteers.
- Live GPS volunteer tracking and multi-stop pickup route optimization.
- Cold-chain temperature/food-safety checklist verification for high-risk perishables.
- Multi-city onboarding and regional analytics beyond the Hyderabad, Sindh pilot.

---

## 13. Developer & Academic Information

**Project:** MealMitar — BSCS Final Year Project (FYP)  
**Institution:** Department of Computer Science, SZABIST University, Hyderabad Campus  
**Repository:** https://github.com/kirtansadhwani/MealMitar

### Core Team
- **Kirtan Sadhwani** — Creator, Full-Stack Developer, Graphic Designer & UI/UX Lead ([GitHub](https://github.com/kirtansadhwani))
- **Darshana Bai** — Co-Creator & System Architecture Lead

### Faculty Supervision
- **Ma'am Saima Jatoi** — Final Year Project (FYP) Supervisor, SZABIST Hyderabad
- **Sir Humair Bughio** — Head FYP Supervisor & Program Manager (CS Department), SZABIST Hyderabad

---

*MealMitar — Every Meal Matters.*
