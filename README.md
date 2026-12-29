# 🍱 MealMitar – Surplus Food Redistribution Platform

**Connecting surplus food with people who need it.**

MealMitar is a location-aware, multi-role web application designed to reduce food waste by connecting food donors with individuals, verified NGOs, shelters, and community volunteers. The platform facilitates the redistribution of edible surplus food through a centralized digital system.

Initially developed for a pilot implementation in **Hyderabad, Sindh, Pakistan**, MealMitar aims to promote food sustainability, community collaboration, and responsible food management.

---

## 🌍 Project Overview

Every day, restaurants, bakeries, university canteens, event venues, and individuals generate surplus food that often goes to waste. At the same time, many individuals and charitable organizations struggle to access sufficient food.

MealMitar addresses this challenge by providing a digital platform where donors can publish available surplus food, recipients can discover nearby donations, and volunteers can coordinate food pickups.

### 🎯 Project Objectives

- Reduce edible food waste through digital food redistribution.
- Connect food donors with individuals and verified organizations.
- Facilitate location-based food discovery and matching.
- Enable volunteers to coordinate food pickup and handover.
- Provide administrators with tools for verification and platform management.
- Encourage sustainable and community-driven food-sharing practices.

---

## ✨ Key Features

### 👨‍🍳 Food Donors
- Register and manage donor profiles.
- Publish surplus food listings.
- Specify food categories, quantities, locations, and availability.
- Manage and track food donations.

### 🤝 Food Recipients
- Discover available surplus food.
- Search for nearby food donations.
- Claim available food listings.
- Manage food reservations.

### 🏢 NGOs & Shelters
- Register organizations for verification.
- Discover available food donations.
- Access eligible bulk food claims.

### 🚴 Volunteers
- Coordinate food pickups.
- Support communication between donors and recipients.
- Facilitate food handovers.

### 🛡️ Administrator
- Manage platform users.
- Verify NGO registrations.
- Moderate platform activities.
- Monitor donations and platform analytics.

### 📍 Location-Based Services
- Interactive maps using Leaflet.js.
- OpenStreetMap integration.
- Location search and geocoding through Nominatim.
- Location-aware food discovery.

### 🔐 Security & Reliability
- JWT-based authentication.
- Role-based access control.
- Password hashing.
- Transaction-safe food claim locking to prevent double claims.

---

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 18 |
| Build Tool | Vite |
| UI Framework | Bootstrap 5 |
| Icons | Bootstrap Icons |
| Maps | Leaflet.js |
| Map Data | OpenStreetMap |
| Geocoding | Nominatim |
| Backend | Python 3.x |
| Framework | Flask |
| API | Flask REST API |
| ORM | SQLAlchemy 2.x |
| Database | MySQL 8 |
| Authentication | Flask-JWT-Extended |
| Password Security | Flask-Bcrypt |
| Database Migration | Flask-Migrate |
| Scheduling | APScheduler |
| Testing | Pytest |

---

## 🏗️ System Architecture

MealMitar follows a client-server architecture consisting of three major layers:

1. **Presentation Layer:** React-based frontend for user interaction.
2. **Application Layer:** Flask REST API for business logic, authentication, and platform operations.
3. **Database Layer:** MySQL for persistent and structured data storage.

The frontend communicates with the backend through REST API endpoints, while the backend manages database operations through SQLAlchemy.

---

## 💻 Installation & Setup

Follow these instructions to run MealMitar locally on Windows.

### Prerequisites

Install the following software:

- Python 3.12
- Node.js LTS
- MySQL 8
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/kirtansadhwani/MealMitar.git
```

Navigate into the project:

```bash
cd MealMitar
```

### 2. Database Setup

Create the MySQL database and tables using the provided schema:

```bash
mysql -u root -p < backend/schema.sql
```

Enter your MySQL password when prompted.

### 3. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate the environment:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install the required dependencies:

```bash
pip install -r requirements.txt
```

Create your environment configuration:

```powershell
copy .env.example .env
```

Configure the following variables in `backend/.env`:

- `DATABASE_URL`
- `SECRET_KEY`
- `JWT_SECRET_KEY`

Configure your local database credentials and secure application secrets.

Seed the database:

```powershell
$env:FLASK_APP = "run.py"
flask seed
```

Start the backend server:

```bash
python run.py
```

Backend API:

`http://127.0.0.1:5000`

API health check:

`http://127.0.0.1:5000/api/v1/health`

### 4. Frontend Setup

Open a second terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open your browser:

`http://localhost:5173`

---

## 🧪 Testing

MealMitar uses Pytest for backend testing.

Navigate to the backend directory:

```bash
cd backend
```

Activate the virtual environment:

```powershell
.\.venv\Scripts\Activate.ps1
```

Run automated tests:

```bash
pytest -v
```

For testing MySQL-based concurrency and claim locking, configure the test database:

```powershell
$env:TEST_DATABASE_URL = "mysql+pymysql://root:your_password@127.0.0.1:3306/mealmitar_test?charset=utf8mb4"
```

Then execute:

```bash
pytest -v
```

---

## 📍 Initial Pilot Location

**Hyderabad, Sindh, Pakistan**

MealMitar is initially designed around a Hyderabad pilot to demonstrate how digital food redistribution can connect local donors, recipients, NGOs, shelters, and volunteers.

---

## 🔮 Future Enhancements

Potential future improvements include:

- Real-time notifications for food availability.
- Enhanced food donation analytics and impact reporting.
- Improved volunteer coordination.
- Mobile application integration.
- Additional location-based matching capabilities.
- Expansion to other cities.

---

## 🎓 Academic Project

**Project Name:** MealMitar  
**Project Category:** Final Year Project (FYP)  
**Domain:** Web Development, Food Sustainability & Social Impact  
**Institution:** SZABIST Hyderabad  

---

## 👨‍💻 Developer

**Kirtan Kumar**

Computer Science Student | SZABIST Hyderabad

GitHub: https://github.com/kirtansadhwani

Project Repository: https://github.com/kirtansadhwani/MealMitar

---

## ❤️ Our Mission

**"Reducing food waste, connecting communities, and making surplus food accessible to those who need it."**

MealMitar — Every Meal Matters.

---

*Developed as a Final Year Project with the goal of promoting food sustainability and community-driven food redistribution.*
