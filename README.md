# QGuard Demo Scheduling System
# QGuard Demo Scheduling System

> **Enterprise Post-Quantum Cryptography Demo Scheduling Platform for TrevasQ Quantum Solutions.**
> *Technical Assessment Submission for Software Developer Intern Position.*

---

## 1. Project Overview

**QGuard** is TrevasQ Quantum Solutions' flagship cybersecurity platform, protecting enterprise infrastructure against future quantum threats (*"Harvest Now, Decrypt Later"*) using NIST-standardized Post-Quantum Cryptography (ML-KEM and ML-DSA).

This system provides a clean, robust, and full-featured **Demo Scheduling System** allowing prospective enterprise clients (CISOs, security architects, engineering leaders) to book 30-minute interactive product demonstrations. It features automatic browser timezone conversion, database-level double-booking concurrency protection, cryptographically secure token-based rescheduling/cancellation, "My Bookings" management dashboard, and automated RFC 5545 `.ics` calendar invitation generation with email delivery and Outlook compatibility.

---

## 2. System Architecture

```mermaid
graph TD
    Prospect["Enterprise Prospect"]
    
    subgraph Frontend ["Frontend (React + Vite + Tailwind CSS)"]
        Landing["QGuard Landing Page"]
        BookingFlow["4-Step Booking Modal"]
        MyBookings["My Bookings & Management Dashboard"]
    end

    subgraph Backend ["Backend (FastAPI + Python 3.12+)"]
        APIRoutes["REST API Routes (/api/*)"]
        BookingService["Booking Engine & Slot Calculator"]
        SecurityService["Python secrets Token Generator"]
        ICSEngine["RFC 5545 icalendar & Outlook Generator"]
        EmailEngine["SMTP Service / Dev Fallback Logger"]
    end

    subgraph Storage ["Database Layer"]
        PostgreSQL[("PostgreSQL 16 (Docker / Production)")]
    end

    Prospect -->|1. Browses Platform| Landing
    Prospect -->|2. Selects Slot & Submits Info| BookingFlow
    BookingFlow -->|GET /api/availability| APIRoutes
    BookingFlow -->|POST /api/bookings - Only on Step 3 Confirm| APIRoutes
    
    APIRoutes --> BookingService
    BookingService -->|3. Database-enforced unique active_slot| Storage
    BookingService --> SecurityService
    BookingService --> ICSEngine
    BookingService --> EmailEngine
    
    EmailEngine -.->|4. Dispatches Confirmation & .ics Invite| Prospect
    
    Prospect -->|5. Token Reschedule / Cancel / View| MyBookings
    MyBookings -->|POST /api/bookings/batch-lookup| APIRoutes
    MyBookings -->|POST /api/bookings/:token/reschedule| APIRoutes
    MyBookings -->|POST /api/bookings/:token/cancel| APIRoutes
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

## 4. Key Engineering Implementations

### 4.1. Double-Booking Prevention & Concurrency Protection
Preventing two prospects from booking the same slot is enforced at the **database constraint and transaction level**:

1. **Unique Active Slot Database Constraint (`active_slot`)**:
   - The database enforces a `UNIQUE` index on the `active_slot` column (e.g. `'2026-09-03 14:00:00'`).
   - When active, `active_slot` holds the UTC timestamp. When cancelled, `active_slot` is set to `NULL`, immediately permitting rebooking.
2. **Database-Enforced Conflict Protection**:
   - Booking creation relies on the database's unique `active_slot` constraint so concurrent requests for the same active slot cannot both succeed.
3. **Database-Level Integrity Error Catching**:
   - Any simultaneous collision at the exact same millisecond that bypasses application checks is trapped by the DB engine and converted into a `409 Conflict` HTTP error response.
4. **Rescheduling & Cancellation Atomicity**:
   - Rescheduling atomically updates `start_time_utc`, `end_time_utc`, `active_slot`, and increments `sequence += 1` in a single transaction.
   - Cancellation sets `status = 'CANCELLED'` and clears `active_slot = None`.

### 4.2. Booking Only Upon Final Confirmation
- Slot selection and reviewing do **NOT** reserve or lock database rows.
- Database records are created **only** when the user explicitly clicks the final "Confirm & Schedule Demo" action on Step 3.
- Closing or refreshing the modal prior to Step 3 leaves the slot completely free and unallocated.

### 4.3. My Bookings & Token Management Dashboard
- Accessible via the **"My Bookings"** navigation button.
- Automatically tracks bookings made in the user's browser via `localStorage` and syncs live status in real time with `POST /api/bookings/batch-lookup`.
- Allows users on new devices to import and manage bookings using their private 32-character tokens.
- Displays full booking cards: reference, attendee name, company, formatted localized time, status (`CONFIRMED` / `CANCELLED`), 1-click Reschedule, 1-click Cancel, and 1-click `.ics` download.

### 4.4. RFC 5545 & Microsoft Outlook Calendar Compatibility
- Generates standards-compliant `.ics` files compatible with Outlook, Google Calendar, Apple Calendar, and Office 365.
- Includes `METHOD:REQUEST` in headers and calendar root for proper meeting invitations.
- Sets Microsoft CDO properties: `X-MICROSOFT-CDO-BUSYSTATUS:BUSY` (or `FREE` on cancellation), `X-MICROSOFT-CDO-INTENDEDSTATUS:BUSY`.
- Uses stable deterministic `UID: qguard-demo-{booking_reference}@trevasq.com` and sequence numbers (`SEQUENCE: 0`, incrementing to `1`, `2` on rescheduling).
- Sets `METHOD:CANCEL` and `STATUS:CANCELLED` on cancellation invitations.

### 4.5. Timezone Handling Strategy
- **Browser Auto-Detection**: The frontend automatically identifies the user's local timezone via `Intl.DateTimeFormat().resolvedOptions().timeZone`.
- **Manual Timezone Switching**: Users can toggle between any global timezone (e.g. America/New_York, Europe/London, Asia/Tokyo, Asia/Kolkata, UTC).
- **Universal UTC Storage**: All database timestamps (`start_time_utc`, `end_time_utc`) are stored strictly in UTC.
- **Dynamic Conversion**: The `/api/availability` endpoint projects business hours (10:00–17:00 EST) into the client's requested timezone.

### 4.6. Email Delivery & Transparent Dev Mode
- Formats responsive branded HTML and plain-text emails with attached `.ics` invitations.
- If SMTP credentials are configured in `.env`, emails are dispatched via SMTP with STARTTLS.
- If SMTP is unconfigured, the service logs formatted notification payloads to the console without failing or stalling the booking.

---

## 5. Database Schema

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
| `active_slot` | VARCHAR(64) | Unique, Nullable, Indexed | Enforces 1 active booking per slot |
| `sequence` | INTEGER | Default: 0 | RFC 5545 sequence tracker |
| `timezone` | VARCHAR(64) | Not Null | Attendee preferred timezone |
| `status` | VARCHAR(20) | Not Null, Default: `'CONFIRMED'` | `'CONFIRMED'`, `'CANCELLED'`, `'RESCHEDULED'` |
| `reschedule_token` | VARCHAR(64) | Unique, Indexed | 256-bit secure reschedule authorization |
| `cancel_token` | VARCHAR(64) | Unique, Indexed | 256-bit secure cancellation authorization |
| `created_at` | DATETIME | Server Default: NOW() | Audit creation timestamp |
| `updated_at` | DATETIME | Server Default: NOW() | Audit update timestamp |

---

## 6. REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service uptime and health inspection |
| `GET` | `/api/availability?date=YYYY-MM-DD&timezone=...` | 30-min available business slots in timezone |
| `POST` | `/api/bookings` | Create a confirmed demo booking |
| `POST` | `/api/bookings/batch-lookup` | Batch lookup bookings by tokens for My Bookings |
| `GET` | `/api/bookings/{token}` | Lookup booking details by secure token |
| `POST` | `/api/bookings/{token}/reschedule` | Reschedule booking to a new time slot |
| `POST` | `/api/bookings/{token}/cancel` | Cancel booking and liberate slot |
| `GET` | `/api/bookings/{reference}/ics` | Download Outlook-compatible RFC 5545 `.ics` file |

---

## 7. Local Setup & Execution

### Prerequisites
- Python 3.12+ (or Python 3.14)
- Node.js 18+ and npm
- Docker & Docker Compose (optional)

---

### Option A: Running with Docker Compose

```bash
docker compose up --build
```
- **Frontend UI**: [http://localhost:5173](http://localhost:5173)
- **Backend API Docs (Swagger)**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Backend Health Check**: [http://localhost:8000/api/health](http://localhost:8000/api/health)

---

### Option B: Running Locally (Zero Dependencies)

#### 1. Start Backend:
```bash
cd backend
python -m venv venv
# Windows:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

#### 2. Start Frontend:
```bash
cd frontend
npm install
npm run dev
```

Visit [http://localhost:5173](http://localhost:5173).

---

## 8. Automated Tests & Verification

### Running the Pytest Suite (15 Test Cases):
```bash
cd backend
pytest app/tests/test_bookings.py -v
```

**Test Coverage**:
1. `test_health_check`: Verifies API uptime and health schema.
2. `test_availability_business_hours`: Verifies 14 daily 30-min business slots between 10:00 and 17:00 EST.
3. `test_availability_weekend_empty`: Verifies weekends return 0 slots.
4. `test_create_booking_success`: Verifies complete booking lifecycle, UTC conversion, and token generation.
5. `test_double_booking_prevention_sequential`: Verifies sequential duplicate booking returns `409 Conflict`.
6. `test_true_concurrent_double_booking_race`: Multi-threaded test hammering 10 concurrent requests at the exact same millisecond. Asserts exactly 1 succeeds (201) and 9 receive `409 Conflict`.
7. `test_validation_errors`: Verifies input validation for bad emails, invalid timezones, and blank fields.
8. `test_reschedule_flow_and_sequence_increment`: Verifies slot liberation, new slot lock, and sequence increment to 1.
9. `test_reschedule_conflict_prevention`: Verifies rescheduling into an occupied slot returns `409 Conflict`.
10. `test_cancel_flow_and_slot_liberation`: Verifies status `CANCELLED` and immediate availability in the slot picker.
11. `test_ics_rfc5545_and_outlook_attributes`: Parses ICS with `icalendar`, checks UID, SEQUENCE, `METHOD:REQUEST`, and `X-MICROSOFT-CDO-BUSYSTATUS:BUSY`.
12. `test_ics_cancellation_attributes`: Checks cancellation ICS for `METHOD:CANCEL`, `STATUS:CANCELLED`, and `BUSYSTATUS:FREE`.
13. `test_batch_lookup_my_bookings`: Verifies token batch lookup for the My Bookings dashboard.
14. `test_timezone_calculations_global`: Validates timezone projections across `America/New_York`, `Asia/Kolkata`, `Asia/Tokyo`, `Europe/London`, `UTC`.
15. `test_invalid_token_404`: Verifies `404 Not Found` for invalid or forged tokens.

### Running the Live E2E Integration Suite:
```bash
cd backend
python test_e2e_live.py
```
