# QGuard Demo Scheduling System

> **Enterprise Post-Quantum Cryptography Demo Scheduling Platform for TrevasQ Quantum Solutions.**
> *Technical Assessment Submission for Software Developer Intern Position.*

---

## 1. Project Overview

**QGuard** is TrevasQ Quantum Solutions' flagship cybersecurity platform, protecting enterprise infrastructure against future quantum threats (*"Harvest Now, Decrypt Later"*) using NIST-standardized Post-Quantum Cryptography (ML-KEM and ML-DSA).

This system provides a clean, robust, and full-featured **Demo Scheduling MVP** allowing prospective enterprise clients (CISOs, security architects, engineering leaders) to book 30-minute interactive product demonstrations. It features automatic browser timezone conversion, database-level double-booking concurrency protection, cryptographically secure token-based rescheduling/cancellation, and automated `.ics` calendar invitation generation with email delivery.

---

## 2. System Architecture

```mermaid
graph TD
    Prospect["Enterprise Prospect"]
    
    subgraph Frontend ["Frontend (React + Vite + Tailwind CSS)"]
        Landing["QGuard Landing Page"]
        BookingFlow["4-Step Booking Modal"]
        ManageFlow["Reschedule / Cancel Manager"]
    end

    subgraph Backend ["Backend (FastAPI + Python 3.12+)"]
        APIRoutes["REST API Routes (/api/*)"]
        BookingService["Booking Engine & Slot Calculator"]
        SecurityService["Python secrets Token Generator"]
        ICSEngine["RFC 5545 icalendar Generator"]
        EmailEngine["SMTP Service / Dev Fallback Logger"]
    end

    subgraph Storage ["Database Layer"]
        MySQL[("MySQL 8.0 (Docker / Production)")]
        SQLite[("SQLite (Zero-Dependency Dev Fallback)")]
    end

    Prospect -->|1. Browses Platform| Landing
    Prospect -->|2. Selects Slot & Submits Info| BookingFlow
    BookingFlow -->|GET /api/availability| APIRoutes
    BookingFlow -->|POST /api/bookings| APIRoutes
    
    APIRoutes --> BookingService
    BookingService -->|3. Pessimistic Row Lock & Unique Slot Verification| Storage
    BookingService --> SecurityService
    BookingService --> ICSEngine
    BookingService --> EmailEngine
    
    EmailEngine -.->|4. Dispatches Confirmation & .ics Invite| Prospect
    
    Prospect -->|5. Token Reschedule / Cancel| ManageFlow
    ManageFlow -->|POST /api/bookings/:token/reschedule| APIRoutes
    ManageFlow -->|POST /api/bookings/:token/cancel| APIRoutes
```

---

## 3. Tech Stack

- **Frontend**:
  - React 18
  - Vite 5
  - Tailwind CSS 3 (Quantum Dark Glassmorphism aesthetic)
  - Lucide React (featherweight SVG icons)
- **Backend**:
  - Python 3.12+ / 3.14
  - FastAPI (High-performance async REST framework)
  - Pydantic v2 & Pydantic Settings (Strict runtime validation)
  - SQLAlchemy 2.0 (Relational ORM and transactional query builder)
  - PyMySQL & Cryptography (MySQL database driver)
  - `zoneinfo` (Python standard library IANA timezone conversion)
  - `secrets` (Cryptographically strong pseudo-random number generator for tokens)
  - `icalendar` (RFC 5545 standard calendar event file generator)
- **Database**:
  - MySQL 8.0 (Containerized with healthcheck)
  - SQLite (Built-in lightweight fallback for zero-dependency standalone execution)
- **DevOps & Containerization**:
  - Docker & Docker Compose (Multi-stage container builds)

---

## 4. Key Engineering Highlights & Strategies

### 4.1. Double-Booking Prevention Strategy
Preventing two prospects from booking the exact same time slot is enforced at the **backend and database level**, rather than relying solely on client-side state:

1. **Transactional Isolation & Pessimistic Row-Level Locking**:
   When a booking request arrives, a database transaction is opened (`with db.begin():`). The backend executes a pessimistic locking query on MySQL:
   ```python
   conflict = db.query(Booking).filter(
       Booking.start_time_utc == start_time_utc,
       Booking.status == 'CONFIRMED'
   ).with_for_update().first()
   ```
2. **Atomic Verification**:
   If an existing confirmed booking is found, the transaction is immediately rolled back and a `409 Conflict` HTTP status is returned with a descriptive error message (`"This time slot has already been booked. Please select another slot."`).
3. **Slot Release on Reschedule & Cancellation**:
   - When a booking is rescheduled, the previous slot is updated to the new slot inside a single atomic transaction.
   - When a booking is cancelled, its status is set to `'CANCELLED'`, which immediately frees the slot for future availability calculations.

### 4.2. Timezone Handling Strategy
- **Browser Auto-Detection**: The frontend automatically identifies the user's local timezone via `Intl.DateTimeFormat().resolvedOptions().timeZone`.
- **Manual Timezone Switching**: Users can toggle between any major global timezone (e.g. America/New_York, Europe/London, Asia/Tokyo, Asia/Kolkata, UTC) using the interactive dropdown.
- **Universal UTC Storage**: In accordance with distributed systems best practices, all booking records store start and end timestamps strictly in UTC (`start_time_utc`, `end_time_utc`).
- **Dynamic Conversion**: The `/api/availability` endpoint computes slots within TrevasQ's business hours (10:00–17:00 EST) and converts start/end times into the client's requested timezone for display.

### 4.3. Cryptographically Secure Token Management
- **Zero Account Creation**: In compliance with the requirement, prospects do not create user accounts.
- **Non-Guessable Random Tokens**: Rescheduling and cancellation privileges are granted via independent 256-bit cryptographically secure tokens generated using Python's standard library `secrets.token_urlsafe(32)`.
- **No ID Enumeration**: Predictable database auto-increment IDs are never exposed in management links or authorization contexts.
- **Token Validation**: The backend strictly validates tokens (`GET /api/bookings/{token}`) before executing modifications.

### 4.4. Email & .ICS Calendar Invitation with Fallback
- **RFC 5545 Compliance**: Generates valid `.ics` calendar invitation files with `UID`, `ORGANIZER`, `ATTENDEE`, UTC timestamps, meeting URLs, and cancellation methods.
- **Multipart HTML + Plaintext**: Emails render a modern, branded HTML layout with key details and embedded links.
- **Development Fallback Mode**: If SMTP environment variables are not configured locally, the email service logs the full email payload and attachment size to the application logs without crashing or failing the booking.

---

## 5. Database Schema

The system uses a single relational `bookings` table with composite indexing for query performance:

| Field | Type | Attributes | Description |
|---|---|---|---|
| `id` | INTEGER | PK, Auto Increment | Internal primary key |
| `booking_reference` | VARCHAR(20) | Unique, Indexed | Human-readable reference (e.g. `TQ-849201`) |
| `name` | VARCHAR(100) | Not Null | Attendee full name |
| `email` | VARCHAR(255) | Not Null, Indexed | Attendee work email |
| `company` | VARCHAR(100) | Not Null | Attendee organization |
| `job_title` | VARCHAR(100) | Not Null | Professional role |
| `phone` | VARCHAR(30) | Nullable | Optional contact number |
| `start_time_utc` | DATETIME | Not Null, Indexed | Slot start in UTC |
| `end_time_utc` | DATETIME | Not Null | Slot end in UTC (30 mins) |
| `timezone` | VARCHAR(64) | Not Null | Attendee preferred timezone |
| `status` | VARCHAR(20) | Not Null, Default: `'CONFIRMED'` | `'CONFIRMED'`, `'CANCELLED'`, `'RESCHEDULED'` |
| `reschedule_token` | VARCHAR(64) | Unique, Indexed | 256-bit secure reschedule authorization |
| `cancel_token` | VARCHAR(64) | Unique, Indexed | 256-bit secure cancellation authorization |
| `created_at` | DATETIME | Server Default: NOW() | Audit creation timestamp |
| `updated_at` | DATETIME | Server Default: NOW() | Audit update timestamp |

**Indexes**:
- `ix_active_slot`: Composite index on `(start_time_utc, status)` for fast conflict checking and row locking.

---

## 6. REST API Reference

### 6.1. `GET /api/availability`
Fetch available 30-minute business slots for a date in the requested timezone.
- **Query Parameters**:
  - `date`: `YYYY-MM-DD` (e.g., `2026-09-01`)
  - `timezone`: IANA timezone string (e.g., `America/New_York`)
- **Response** (`200 OK`):
  ```json
  {
    "date": "2026-09-01",
    "timezone": "America/New_York",
    "organizer_timezone": "America/New_York",
    "business_hours_start": "10:00",
    "business_hours_end": "17:00",
    "slots": [
      {
        "start_time_utc": "2026-09-01T14:00:00Z",
        "end_time_utc": "2026-09-01T14:30:00Z",
        "start_time_local": "10:00 AM",
        "end_time_local": "10:30 AM",
        "formatted_date": "Tuesday, September 01, 2026",
        "is_available": true,
        "status": "AVAILABLE"
      }
    ]
  }
  ```

### 6.2. `POST /api/bookings`
Submit a new demo booking.
- **Request Body**:
  ```json
  {
    "name": "Dr. Sarah Connor",
    "email": "s.connor@cyberdyne.com",
    "company": "Cyberdyne Systems",
    "job_title": "CISO",
    "phone": "+1-555-019-2834",
    "start_time_utc": "2026-09-01T14:00:00Z",
    "timezone": "America/New_York"
  }
  ```
- **Response** (`201 Created`):
  ```json
  {
    "booking_reference": "TQ-849201",
    "name": "Dr. Sarah Connor",
    "email": "s.connor@cyberdyne.com",
    "company": "Cyberdyne Systems",
    "job_title": "CISO",
    "start_time_utc": "2026-09-01T14:00:00Z",
    "end_time_utc": "2026-09-01T14:30:00Z",
    "start_time_local": "10:00 AM",
    "end_time_local": "10:30 AM",
    "timezone": "America/New_York",
    "status": "CONFIRMED",
    "reschedule_token": "a8B9...32chars",
    "cancel_token": "k9L2...32chars",
    "reschedule_url": "http://localhost:5173/#manage?token=a8B9...",
    "cancel_url": "http://localhost:5173/#manage?token=k9L2...",
    "ics_download_url": "/api/bookings/TQ-849201/ics",
    "meeting_url": "https://meet.trevasq.com/qguard-demo-room",
    "message": "Demo session booked successfully."
  }
  ```

### 6.3. `GET /api/bookings/{token}`
Inspect booking details using either a reschedule or cancellation token.
- **Response** (`200 OK` or `404 Not Found`).

### 6.4. `POST /api/bookings/{token}/reschedule`
Reschedule an existing booking to a new time slot.
- **Request Body**:
  ```json
  {
    "new_start_time_utc": "2026-09-02T15:00:00Z",
    "timezone": "America/Chicago"
  }
  ```
- **Response** (`200 OK` or `409 Conflict`).

### 6.5. `POST /api/bookings/{token}/cancel`
Cancel a booking and release the slot.
- **Response** (`200 OK`).

### 6.6. `GET /api/bookings/{reference}/ics`
Direct download of the RFC 5545 `.ics` calendar invitation file.

---

## 7. Folder Structure

```
qguard-scheduling/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py            # Pydantic BaseSettings for environment variables
│   │   ├── database.py          # SQLAlchemy engine, session maker, and table init
│   │   ├── models.py            # Booking ORM model with composite indexes
│   │   ├── schemas.py           # Pydantic request/response validation models
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── booking_service.py # Concurrency lock, slot math, double-booking logic
│   │   │   ├── email_service.py   # HTML email builder & dev fallback logger
│   │   │   └── ics_service.py     # RFC 5545 .ics calendar generator
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   └── routes.py          # REST endpoints (availability, bookings, ics)
│   │   ├── tests/
│   │   │   ├── __init__.py
│   │   │   └── test_bookings.py   # 10 Pytest automated test suites
│   │   └── main.py              # FastAPI app setup, CORS, and exception handlers
│   ├── Dockerfile               # Backend Docker container definition
│   └── requirements.txt         # Python package dependencies
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── Hero.jsx
│   │   │   ├── Features.jsx
│   │   │   ├── SecurityBanner.jsx
│   │   │   ├── Toast.jsx
│   │   │   ├── BookingModal/
│   │   │   │   ├── BookingModal.jsx       # 4-step dialog container
│   │   │   │   ├── Step1Details.jsx       # Visitor info form
│   │   │   │   ├── Step2DateTime.jsx      # Timezone & 30-min slot picker
│   │   │   │   ├── Step3Review.jsx        # Summary & conflict error handler
│   │   │   │   └── Step4Confirmation.jsx  # Reference, .ics download & token links
│   │   │   └── RescheduleCancelModal.jsx  # Token-based reschedule & cancel view
│   │   ├── services/
│   │   │   └── api.js          # REST client wrapper with error handling
│   │   ├── App.jsx             # Root layout and URL token routing
│   │   ├── main.jsx            # React 18 DOM mount
│   │   └── index.css           # Tailwind directives & quantum glass theme
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── Dockerfile               # Multi-stage Nginx frontend container
├── docker-compose.yml           # Multi-service container orchestration
├── .env.example                 # Environment configuration template
├── .gitignore
└── README.md
```

---

## 8. Local Setup & Execution

### Prerequisites
- Python 3.12+ installed
- Node.js 18+ and npm installed
- Docker & Docker Compose (optional for containerized run)

---

### Option A: Running with Docker Compose (Recommended)

1. Clone or navigate to the project root directory:
   ```bash
   cd qguard-scheduling
   ```
2. Launch all services (MySQL, FastAPI Backend, React Frontend):
   ```bash
   docker compose up --build
   ```
3. Open your browser:
   - **Frontend UI**: [http://localhost:5173](http://localhost:5173)
   - **Backend API Docs (Swagger UI)**: [http://localhost:8000/docs](http://localhost:8000/docs)
   - **Backend Health Check**: [http://localhost:8000/api/health](http://localhost:8000/api/health)

---

### Option B: Running Locally (Standalone / Zero Dependencies)

#### Step 1: Backend Setup
1. Navigate to `backend`:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   # Windows PowerShell
   python -m venv venv
   .\venv\Scripts\Activate.ps1

   # macOS / Linux
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the FastAPI server (uses SQLite fallback by default if MySQL is not running):
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```

#### Step 2: Frontend Setup
1. In a separate terminal, navigate to `frontend`:
   ```bash
   cd frontend
   ```
2. Install packages:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Access the web app at [http://localhost:5173](http://localhost:5173).

---

## 9. Running Automated Tests

The backend includes a comprehensive automated test suite testing business hour calculations, timezone conversions, double-booking prevention, concurrency race conditions, rescheduling, cancellation, token validation, and `.ics` calendar generation:

```bash
cd backend
pytest app/tests/test_bookings.py -v
```

**Test Suite Coverage Summary**:
- `test_health_check`: Verifies API uptime and health check endpoint.
- `test_availability_business_hours`: Verifies 30-minute business slot generation and timezone math.
- `test_availability_weekend_empty`: Verifies weekend non-business days return no slots.
- `test_create_booking_success`: Verifies complete booking lifecycle and token generation.
- `test_double_booking_prevention`: Verifies attempting to book the same slot returns `409 Conflict`.
- `test_validation_errors`: Verifies rejection of invalid emails and invalid IANA timezone strings.
- `test_reschedule_flow`: Verifies slot release, new slot lock, and updated booking record.
- `test_cancel_flow`: Verifies status change to `CANCELLED` and slot liberation in availability API.
- `test_ics_download`: Verifies RFC 5545 calendar invitation payload.
- `test_invalid_token_404`: Verifies `404 Not Found` for forged or non-existent tokens.

---

## 10. Key Files for Interview Review

For a technical assessment interview review, the most important business logic and architectural decisions are located in:

1. **`backend/app/services/booking_service.py`**:
   Contains slot generation math, timezone conversion between organizer and attendee, database-level double-booking row locking (`with_for_update()`), atomic slot release, and secure token verification.
2. **`backend/app/models.py`**:
   Contains the SQLAlchemy data model, composite index `(start_time_utc, status)` for fast queries and concurrency locks, and audit timestamps.
3. **`backend/app/services/ics_service.py`**:
   Contains RFC 5545 standard calendar generation using the `icalendar` library with organizer, attendee, and timezone metadata.
4. **`backend/app/services/email_service.py`**:
   Contains responsive HTML email formatting, `.ics` file attachment, SMTP dispatch, and offline dev fallback logging.
5. **`frontend/src/components/BookingModal/Step2DateTime.jsx`**:
   Contains the real-time timezone auto-detection, dynamic date selector, and interactive 30-minute demo slot grid.
6. **`frontend/src/components/RescheduleCancelModal.jsx`**:
   Contains the token-based management interface for rescheduling and cancelling demos.

---

## 11. Assumptions & Future Enhancements

- **Assumptions**:
  - Business hours are set to Monday–Friday 10:00 to 17:00 EST (configurable in `.env`).
  - Slots are 30 minutes in duration with zero buffer required between demos.
  - Prospect attendees can book any future weekday up to 14 days in advance.
- **Future Production Enhancements**:
  - Webhook integration with enterprise CRM platforms (e.g. Salesforce / HubSpot).
  - Integration with Zoom / Google Meet / Microsoft Teams API for automated dynamic video room generation.
  - Multi-host assignment (round-robin scheduling across multiple Solutions Architects).
