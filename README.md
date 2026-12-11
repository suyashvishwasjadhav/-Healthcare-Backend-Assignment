# Healthcare Backend Assignment

A RESTful backend system for managing users, patients, doctors, and patient-doctor assignments built with **Django**, **Django REST Framework (DRF)**, **SimpleJWT**, and **PostgreSQL**, complete with a built-in **Frontend Web App & Postman-style API Console**.

---

## Quick Start: Commands to Run Project (Backend + Frontend)

> **Note:** Running `python manage.py runserver` starts **both** the Django REST API (`/api/`) and the built-in Frontend UI (`http://127.0.0.1:8000/`) in one command—no separate Node/npm server is required.

### 1. Start PostgreSQL & Create Database
**macOS (Homebrew):**
```bash
brew services start postgresql@16
psql postgres -c "CREATE USER healthcare_user WITH PASSWORD 'healthcare_pass' CREATEDB;"
psql postgres -c "CREATE DATABASE healthcare_db OWNER healthcare_user;"
```
**Windows (PowerShell / psql):**
Ensure the PostgreSQL service is running in **Services** (`postgresql-x64-*`), then run:
```powershell
psql -U postgres -c "CREATE USER healthcare_user WITH PASSWORD 'healthcare_pass' CREATEDB;"
psql -U postgres -c "CREATE DATABASE healthcare_db OWNER healthcare_user;"
```

### 2. Create Virtual Environment & Install Dependencies
**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```
**Windows (PowerShell):**
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```
*(In Windows CMD, activate with `.venv\Scripts\activate.bat`)*

### 3. Configure Environment Variables
**macOS / Linux:**
```bash
cp .env.example .env
```
**Windows (PowerShell / CMD):**
```powershell
copy .env.example .env
```
*(Update `SECRET_KEY` and `DB_PASSWORD` in `.env` if needed.)*

### 4. Run Database Migrations (macOS / Linux / Windows)
```bash
python manage.py makemigrations
python manage.py migrate
```

### 5. Run the Server & Open Frontend (macOS / Linux / Windows)
```bash
python manage.py runserver
```
Once running:
- **Frontend UI (App View & Postman-style API Console):** http://127.0.0.1:8000/
- **Django Admin:** http://127.0.0.1:8000/admin/
- **REST API Base URL:** http://127.0.0.1:8000/api/

### 6. Run Automated Tests (macOS / Linux / Windows)
```bash
python manage.py test
```

---

## Features
- **Custom User Authentication**: Registration and login using `name`, `email`, and `password` with JWT (`access` & `refresh` tokens via `djangorestframework-simplejwt`).
- **Patient Management**: Authenticated CRUD APIs scoped so users can only view and manage patients they created.
- **Doctor Management**: Authenticated CRUD APIs for managing doctor records.
- **Patient-Doctor Mapping**: Assign doctors to patients, view all mappings, view doctors assigned to a specific patient, and remove assignments.
- **Interactive Frontend (`frontend/`)**:
  - **App View (Buttons)**: Starts at Login/Register and unlocks a full Patients, Doctors, and Assignments dashboard.
  - **API Console (Postman)**: Guided 16-step API walkthrough with per-endpoint checkmarks, request builder, and live JSON response inspector.
- **Postman Collection**: Ready-to-import `postman_collection.json` with auto-saved JWT token scripts.
- **Environment Configuration**: Sensitive settings loaded via `.env` (`python-dotenv`).
- **Consistent Error Handling & Validation**: Input validation and structured JSON error responses across all endpoints.

## Project Structure
```text
healthcare_project/     # Project settings, URLs, exception handler
accounts/               # Custom User model & JWT authentication APIs
patients/               # Patient model, ownership permissions, & CRUD APIs
doctors/                # Doctor model & CRUD APIs
mappings/               # PatientDoctorMapping model & mapping APIs
frontend/               # Interactive Web UI (App View + Postman API Console)
postman_collection.json # Importable Postman collection
```

## API Endpoints

### Authentication (`/api/auth/`)
| Method | Endpoint | Auth Required | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register/` | No | Register a user (`name`, `email`, `password`) |
| `POST` | `/api/auth/login/` | No | Log in (`email`, `password`) and receive JWT tokens |
| `POST` | `/api/auth/token/refresh/` | No | Refresh access token using `refresh` token |

### Patients (`/api/patients/`)
Include header `Authorization: Bearer <access_token>` for all requests below.
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/patients/` | Add a new patient |
| `GET` | `/api/patients/` | Retrieve all patients created by the authenticated user |
| `GET` | `/api/patients/<id>/` | Get details of a specific patient |
| `PUT` | `/api/patients/<id>/` | Update patient details |
| `DELETE` | `/api/patients/<id>/` | Delete a patient record |

### Doctors (`/api/doctors/`)
Include header `Authorization: Bearer <access_token>` for all requests below.
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/doctors/` | Add a new doctor |
| `GET` | `/api/doctors/` | Retrieve all doctors |
| `GET` | `/api/doctors/<id>/` | Get details of a specific doctor |
| `PUT` | `/api/doctors/<id>/` | Update doctor details |
| `DELETE` | `/api/doctors/<id>/` | Delete a doctor record |

### Patient-Doctor Mappings (`/api/mappings/`)
Include header `Authorization: Bearer <access_token>` for all requests below.
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/mappings/` | Assign a doctor to a patient (`patient`, `doctor`, optional `notes`) |
| `GET` | `/api/mappings/` | Retrieve all patient-doctor mappings |
| `GET` | `/api/mappings/<patient_id>/` | Get all doctors assigned to a specific patient |
| `DELETE` | `/api/mappings/<id>/` | Remove a doctor from a patient by mapping ID |
