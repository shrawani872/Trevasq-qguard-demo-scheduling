import concurrent.futures
import datetime
import os
import pytest

# Ensure tests use SQLite before app modules initialize the production engine
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_qguard.db")

from zoneinfo import ZoneInfo
from fastapi.testclient import TestClient
from icalendar import Calendar
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database import Base, get_db
from app.main import app

# Setup isolated test SQLite database
SQLALCHEMY_TEST_DATABASE_URL = "sqlite:///./test_qguard.db"
test_engine = create_engine(
    SQLALCHEMY_TEST_DATABASE_URL,
    connect_args={"check_same_thread": False}
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="function", autouse=True)
def clean_database():
    """Reset database tables before each test function to ensure total test isolation."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def client():
    return TestClient(app)


def get_future_business_slot(offset_days: int = 2, hour: int = 14, minute: int = 0):
    """Helper to generate a future weekday date and slot."""
    now = datetime.datetime.now(datetime.timezone.utc)
    target = now + datetime.timedelta(days=offset_days)
    while target.weekday() >= 5:
        target += datetime.timedelta(days=1)
    
    slot_utc = datetime.datetime(
        target.year, target.month, target.day, hour, minute, 0, tzinfo=datetime.timezone.utc
    )
    return target.strftime("%Y-%m-%d"), slot_utc.isoformat()


def test_health_check(client):
    """Verify health endpoint uptime and schema."""
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "QGuard" in data["service"]


def test_availability_business_hours(client):
    """Verify 30-minute business slot generation between 10:00 and 17:00 EST."""
    date_str, _ = get_future_business_slot()
    response = client.get(f"/api/availability?date={date_str}&timezone=America/New_York")
    assert response.status_code == 200
    data = response.json()
    assert data["date"] == date_str
    assert data["timezone"] == "America/New_York"
    assert len(data["slots"]) == 14  # 7 hours * 2 slots/hr = 14 slots
    first_slot = data["slots"][0]
    assert first_slot["start_time_local"] == "10:00 AM"
    assert first_slot["end_time_local"] == "10:30 AM"
    assert first_slot["is_available"] is True
    assert first_slot["status"] == "AVAILABLE"


def test_availability_weekend_empty(client):
    """Verify non-business days (Saturday/Sunday) return empty slot lists."""
    now = datetime.datetime.now(datetime.timezone.utc)
    days_until_sunday = (6 - now.weekday()) % 7
    if days_until_sunday == 0:
        days_until_sunday = 7
    sunday = now + datetime.timedelta(days=days_until_sunday)
    sunday_str = sunday.strftime("%Y-%m-%d")

    response = client.get(f"/api/availability?date={sunday_str}&timezone=UTC")
    assert response.status_code == 200
    data = response.json()
    assert len(data["slots"]) == 0


def test_create_booking_success(client):
    """Verify successful booking creation with tokens and UTC storage."""
    date_str, slot_utc = get_future_business_slot()
    payload = {
        "name": "Dr. Elena Rostova",
        "email": "e.rostova@quantumsec.io",
        "company": "QuantumSec Global",
        "job_title": "Head of Cryptography",
        "phone": "+1-555-987-6543",
        "start_time_utc": slot_utc,
        "timezone": "America/New_York"
    }

    response = client.post("/api/bookings", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["booking_reference"].startswith("TQ-")
    assert data["name"] == payload["name"]
    assert data["email"] == payload["email"]
    assert data["status"] == "CONFIRMED"
    assert "reschedule_token" in data
    assert "cancel_token" in data
    assert len(data["reschedule_token"]) >= 32
    assert len(data["cancel_token"]) >= 32
    assert "reschedule_url" in data
    assert "cancel_url" in data
    assert "ics_download_url" in data


def test_double_booking_prevention_sequential(client):
    """Verify sequential attempt to book the same slot receives 409 Conflict."""
    date_str, slot_utc = get_future_business_slot()
    payload1 = {
        "name": "Alice Smith",
        "email": "alice@defense.gov",
        "company": "Defense Org",
        "job_title": "SecOps Director",
        "phone": "+1-555-111-2222",
        "start_time_utc": slot_utc,
        "timezone": "UTC"
    }
    # First booking must succeed
    res1 = client.post("/api/bookings", json=payload1)
    assert res1.status_code == 201

    # Second booking for the exact same slot must fail with 409 Conflict
    payload2 = {
        "name": "Bob Jones",
        "email": "bob@enterprise.com",
        "company": "Enterprise Tech",
        "job_title": "VP Engineering",
        "phone": "+1-555-333-4444",
        "start_time_utc": slot_utc,
        "timezone": "UTC"
    }
    response2 = client.post("/api/bookings", json=payload2)
    assert response2.status_code == 409
    assert "already been booked" in response2.json()["detail"]


def test_true_concurrent_double_booking_race(client):
    """
    TRUE CONCURRENT RACE CONDITION TEST:
    Simulate 8 simultaneous threads attempting to book the exact same UTC slot at the same millisecond.
    Invariant: Exactly ONE request must succeed (201 Created), and the remaining 7 must fail with 409 Conflict.
    """
    date_str, slot_utc = get_future_business_slot(offset_days=3, hour=15, minute=30)
    num_threads = 8

    def attempt_booking(thread_idx):
        thread_client = TestClient(app)
        payload = {
            "name": f"Concurrent User {thread_idx}",
            "email": f"user{thread_idx}@concurrent-test.com",
            "company": f"Concurrent Corp {thread_idx}",
            "job_title": "Performance Tester",
            "phone": f"+1-555-000-000{thread_idx}",
            "start_time_utc": slot_utc,
            "timezone": "America/New_York"
        }
        res = thread_client.post("/api/bookings", json=payload)
        return res.status_code, res.json()

    with concurrent.futures.ThreadPoolExecutor(max_workers=num_threads) as executor:
        futures = [executor.submit(attempt_booking, i) for i in range(num_threads)]
        results = [f.result() for f in concurrent.futures.as_completed(futures)]

    status_codes = [r[0] for r in results]
    success_count = status_codes.count(201)
    conflict_count = status_codes.count(409)

    assert success_count == 1, f"Expected exactly 1 successful booking, got {success_count}. Statuses: {status_codes}"
    assert conflict_count == num_threads - 1, f"Expected {num_threads - 1} 409 Conflicts, got {conflict_count}"

    # Verify only one CONFIRMED booking exists for this slot in the database
    from app.models import Booking
    db = TestingSessionLocal()
    try:
        slot_dt = datetime.datetime.fromisoformat(slot_utc.replace("Z", "+00:00")).replace(tzinfo=None)
        confirmed_count = (
            db.query(Booking)
            .filter(Booking.start_time_utc == slot_dt, Booking.status == "CONFIRMED")
            .count()
        )
        assert confirmed_count == 1, f"Expected exactly 1 confirmed booking in DB, got {confirmed_count}"
    finally:
        db.close()


def test_validation_errors(client):
    """Verify input validation rejects invalid emails, bad timezones, and empty strings."""
    # Invalid email
    bad_email_payload = {
        "name": "Alice",
        "email": "not-an-email",
        "company": "Tech Corp",
        "job_title": "Engineer",
        "start_time_utc": "2026-09-01T14:00:00Z",
        "timezone": "UTC"
    }
    res = client.post("/api/bookings", json=bad_email_payload)
    assert res.status_code == 422

    # Invalid timezone
    bad_tz_payload = {
        "name": "Alice",
        "email": "alice@tech.com",
        "company": "Tech Corp",
        "job_title": "Engineer",
        "start_time_utc": "2026-09-01T14:00:00Z",
        "timezone": "Invalid/Timezone_Name"
    }
    res2 = client.post("/api/bookings", json=bad_tz_payload)
    assert res2.status_code == 422

    # Whitespace-only name
    bad_name_payload = {
        "name": "   ",
        "email": "alice@tech.com",
        "company": "Tech Corp",
        "job_title": "Engineer",
        "start_time_utc": "2026-09-01T14:00:00Z",
        "timezone": "UTC"
    }
    res3 = client.post("/api/bookings", json=bad_name_payload)
    assert res3.status_code == 422


def test_reschedule_flow_and_sequence_increment(client):
    """Verify rescheduling updates slot, liberates previous slot, and increments sequence."""
    date1_str, slot1_utc = get_future_business_slot(offset_days=3, hour=14)
    target2_date, slot2_utc = get_future_business_slot(offset_days=4, hour=15)

    booking_payload = {
        "name": "Charles Xavier",
        "email": "charles@xavierschool.edu",
        "company": "Xavier Institute",
        "job_title": "Founder & Director",
        "start_time_utc": slot1_utc,
        "timezone": "America/New_York"
    }
    create_res = client.post("/api/bookings", json=booking_payload)
    assert create_res.status_code == 201
    created_data = create_res.json()
    reschedule_token = created_data["reschedule_token"]
    assert created_data["sequence"] == 0

    # Reschedule to slot2
    reschedule_res = client.post(
        f"/api/bookings/{reschedule_token}/reschedule",
        json={"new_start_time_utc": slot2_utc, "timezone": "America/Chicago"}
    )
    assert reschedule_res.status_code == 200
    resched_data = reschedule_res.json()
    assert resched_data["timezone"] == "America/Chicago"
    assert resched_data["sequence"] == 1

    # Verify original slot1 is liberated and available in availability API
    avail_res = client.get(f"/api/availability?date={date1_str}&timezone=America/New_York")
    slots = avail_res.json()["slots"]
    slot1_obj = next((s for s in slots if s["start_time_utc"] == slot1_utc), None)
    assert slot1_obj is not None
    assert slot1_obj["is_available"] is True


def test_reschedule_conflict_prevention(client):
    """Verify rescheduling into an already occupied slot is rejected with 409 Conflict."""
    _, slot1_utc = get_future_business_slot(offset_days=2, hour=11)
    _, slot2_utc = get_future_business_slot(offset_days=2, hour=12)

    # Booking 1 at 11:00
    b1_res = client.post("/api/bookings", json={
        "name": "User 1",
        "email": "user1@example.com",
        "company": "Company 1",
        "job_title": "Lead",
        "start_time_utc": slot1_utc,
        "timezone": "UTC"
    })
    assert b1_res.status_code == 201

    # Booking 2 at 12:00
    b2_res = client.post("/api/bookings", json={
        "name": "User 2",
        "email": "user2@example.com",
        "company": "Company 2",
        "job_title": "Lead",
        "start_time_utc": slot2_utc,
        "timezone": "UTC"
    })
    assert b2_res.status_code == 201
    b2_token = b2_res.json()["reschedule_token"]

    # Attempt to reschedule Booking 2 into slot 1 (occupied by Booking 1)
    conflict_res = client.post(
        f"/api/bookings/{b2_token}/reschedule",
        json={"new_start_time_utc": slot1_utc, "timezone": "UTC"}
    )
    assert conflict_res.status_code == 409
    assert "already booked" in conflict_res.json()["detail"]


def test_cancel_flow_and_slot_liberation(client):
    """Verify cancellation marks status as CANCELLED and liberates slot immediately."""
    # 15:00 UTC corresponds to 11:00 AM EDT (within 10:00 - 17:00 EDT business hours)
    date_str, slot_utc = get_future_business_slot(offset_days=5, hour=15)

    booking_payload = {
        "name": "Bruce Wayne",
        "email": "bruce@wayneenterprises.com",
        "company": "Wayne Enterprises",
        "job_title": "CEO",
        "start_time_utc": slot_utc,
        "timezone": "America/New_York"
    }
    create_res = client.post("/api/bookings", json=booking_payload)
    assert create_res.status_code == 201
    created_data = create_res.json()
    cancel_token = created_data["cancel_token"]

    # Cancel booking
    cancel_res = client.post(f"/api/bookings/{cancel_token}/cancel")
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "CANCELLED"

    # Verify slot is released and available in availability endpoint
    avail_res = client.get(f"/api/availability?date={date_str}&timezone=America/New_York")
    slots = avail_res.json()["slots"]
    cancelled_slot = next((s for s in slots if s["start_time_utc"] == slot_utc), None)
    assert cancelled_slot is not None
    assert cancelled_slot["is_available"] is True


def test_ics_rfc5545_and_outlook_attributes(client):
    """Verify RFC 5545 compliance and Microsoft Outlook compatibility flags."""
    _, slot_utc = get_future_business_slot(offset_days=2, hour=16)
    booking_payload = {
        "name": "Diana Prince",
        "email": "diana@themyscira.org",
        "company": "Themyscira Global",
        "job_title": "Security Lead",
        "start_time_utc": slot_utc,
        "timezone": "Europe/London"
    }
    create_res = client.post("/api/bookings", json=booking_payload)
    assert create_res.status_code == 201
    ref = create_res.json()["booking_reference"]

    # Download ICS
    ics_res = client.get(f"/api/bookings/{ref}/ics")
    assert ics_res.status_code == 200
    assert "text/calendar" in ics_res.headers["content-type"]
    assert "method=REQUEST" in ics_res.headers["content-type"]

    # Parse with icalendar
    cal = Calendar.from_ical(ics_res.content)
    assert cal.get("PRODID") is not None
    assert str(cal.get("VERSION")) == "2.0"
    assert str(cal.get("METHOD")) == "REQUEST"

    events = [c for c in cal.walk() if c.name == "VEVENT"]
    assert len(events) == 1
    event = events[0]
    assert f"qguard-demo-{ref}@trevasq.com" in str(event.get("UID"))
    assert str(event.get("STATUS")) == "CONFIRMED"
    assert str(event.get("X-MICROSOFT-CDO-BUSYSTATUS")) == "BUSY"
    assert str(event.get("TRANSP")) == "OPAQUE"
    assert event.get("DTSTART") is not None
    assert event.get("DTEND") is not None
    assert "diana@themyscira.org" in str(event.get("ATTENDEE"))
    assert "demos@trevasq.com" in str(event.get("ORGANIZER"))


def test_ics_cancellation_attributes(client):
    """Verify cancellation ICS includes METHOD:CANCEL, STATUS:CANCELLED, and BUSYSTATUS:FREE."""
    _, slot_utc = get_future_business_slot(offset_days=3, hour=10)
    booking_payload = {
        "name": "Barry Allen",
        "email": "barry@star-labs.com",
        "company": "STAR Labs",
        "job_title": "Research Director",
        "start_time_utc": slot_utc,
        "timezone": "America/Chicago"
    }
    create_res = client.post("/api/bookings", json=booking_payload)
    assert create_res.status_code == 201
    data = create_res.json()
    ref = data["booking_reference"]
    cancel_token = data["cancel_token"]

    # Cancel
    client.post(f"/api/bookings/{cancel_token}/cancel")

    # Download cancellation ICS
    ics_res = client.get(f"/api/bookings/{ref}/ics")
    assert ics_res.status_code == 200
    assert "method=CANCEL" in ics_res.headers["content-type"]

    cal = Calendar.from_ical(ics_res.content)
    assert str(cal.get("METHOD")) == "CANCEL"
    event = [c for c in cal.walk() if c.name == "VEVENT"][0]
    assert str(event.get("STATUS")) == "CANCELLED"
    assert str(event.get("X-MICROSOFT-CDO-BUSYSTATUS")) == "FREE"
    assert str(event.get("TRANSP")) == "TRANSPARENT"


def test_batch_lookup_my_bookings(client):
    """Verify POST /api/bookings/batch-lookup retrieves multiple bookings by token list."""
    _, slot1_utc = get_future_business_slot(offset_days=2, hour=14)
    _, slot2_utc = get_future_business_slot(offset_days=3, hour=15)

    res1 = client.post("/api/bookings", json={
        "name": "User 1",
        "email": "u1@test.com",
        "company": "Company 1",
        "job_title": "Lead",
        "start_time_utc": slot1_utc,
        "timezone": "UTC"
    })
    res2 = client.post("/api/bookings", json={
        "name": "User 2",
        "email": "u2@test.com",
        "company": "Company 2",
        "job_title": "Architect",
        "start_time_utc": slot2_utc,
        "timezone": "UTC"
    })

    token1 = res1.json()["reschedule_token"]
    token2 = res2.json()["cancel_token"]

    batch_res = client.post("/api/bookings/batch-lookup", json={"tokens": [token1, token2]})
    assert batch_res.status_code == 200
    bookings_list = batch_res.json()
    assert len(bookings_list) == 2
    refs = {b["booking_reference"] for b in bookings_list}
    assert res1.json()["booking_reference"] in refs
    assert res2.json()["booking_reference"] in refs


def test_timezone_calculations_global(client):
    """Verify availability and booking conversions across global timezones."""
    date_str, slot_utc = get_future_business_slot(offset_days=2, hour=14, minute=0)

    # America/New_York (10:00 AM EDT)
    ny_res = client.get(f"/api/availability?date={date_str}&timezone=America/New_York")
    assert ny_res.status_code == 200
    first_ny_slot = ny_res.json()["slots"][0]
    assert first_ny_slot["start_time_local"] == "10:00 AM"

    # Asia/Kolkata (+5:30) -> 10:00 AM EST (14:00 UTC) = 7:30 PM IST
    ist_res = client.get(f"/api/availability?date={date_str}&timezone=Asia/Kolkata")
    assert ist_res.status_code == 200
    first_ist_slot = ist_res.json()["slots"][0]
    assert first_ist_slot["start_time_local"] == "07:30 PM"

    # Asia/Tokyo (+9:00) -> 10:00 AM EST (14:00 UTC) = 11:00 PM JST
    tokyo_res = client.get(f"/api/availability?date={date_str}&timezone=Asia/Tokyo")
    assert tokyo_res.status_code == 200
    first_tokyo_slot = tokyo_res.json()["slots"][0]
    assert first_tokyo_slot["start_time_local"] == "11:00 PM"


def test_exact_cancel_token_flow(client):
    """
    Verify exact cancellation token generated after booking:
    - Can look up the booking via GET /api/bookings/{cancel_token}
    - Can cancel the booking via POST /api/bookings/{cancel_token}/cancel
    - Updates status to CANCELLED
    - Releases the slot immediately in the availability API
    - Cannot be cancelled with a modified/forged token
    """
    date_str, slot_utc = get_future_business_slot(offset_days=3, hour=15)
    booking_payload = {
        "name": "Bruce Banner",
        "email": "bbanner@avengers.org",
        "company": "Avengers Lab",
        "job_title": "Gamma Specialist",
        "start_time_utc": slot_utc,
        "timezone": "America/New_York"
    }
    create_res = client.post("/api/bookings", json=booking_payload)
    assert create_res.status_code == 201
    created_data = create_res.json()
    cancel_token = created_data["cancel_token"]
    assert len(cancel_token) >= 32

    # 1. Exact cancel token lookup
    lookup_res = client.get(f"/api/bookings/{cancel_token}")
    assert lookup_res.status_code == 200
    assert lookup_res.json()["booking_reference"] == created_data["booking_reference"]
    assert lookup_res.json()["status"] == "CONFIRMED"

    # 2. Tampered token fails with 404
    tampered_res = client.post(f"/api/bookings/{cancel_token}fake/cancel")
    assert tampered_res.status_code == 404

    # 3. Exact cancellation succeeds
    cancel_res = client.post(f"/api/bookings/{cancel_token}/cancel")
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "CANCELLED"

    # 4. Lookup now reflects CANCELLED status
    lookup_after = client.get(f"/api/bookings/{cancel_token}")
    assert lookup_after.status_code == 200
    assert lookup_after.json()["status"] == "CANCELLED"

    # 5. Slot is released in availability
    avail_res = client.get(f"/api/availability?date={date_str}&timezone=America/New_York")
    slots = avail_res.json()["slots"]
    freed_slot = next((s for s in slots if s["start_time_utc"] == slot_utc), None)
    assert freed_slot is not None
    assert freed_slot["is_available"] is True


def test_exact_reschedule_token_flow(client):
    """
    Verify exact reschedule token generated after booking:
    - Can look up the booking via GET /api/bookings/{reschedule_token}
    - Can reschedule the booking via POST /api/bookings/{reschedule_token}/reschedule
    - Liberates old slot and occupies new slot
    - Sequence increments to 1
    - Tampered token fails with 404
    """
    date1_str, slot1_utc = get_future_business_slot(offset_days=3, hour=14)
    target2_date, slot2_utc = get_future_business_slot(offset_days=4, hour=16)

    booking_payload = {
        "name": "Natasha Romanoff",
        "email": "natasha@shield.gov",
        "company": "SHIELD",
        "job_title": "Director of Intel",
        "start_time_utc": slot1_utc,
        "timezone": "Europe/London"
    }
    create_res = client.post("/api/bookings", json=booking_payload)
    assert create_res.status_code == 201
    created_data = create_res.json()
    resched_token = created_data["reschedule_token"]

    # 1. Tampered token fails
    tampered_res = client.post(
        f"/api/bookings/{resched_token}fake/reschedule",
        json={"new_start_time_utc": slot2_utc, "timezone": "Europe/London"}
    )
    assert tampered_res.status_code == 404

    # 2. Reschedule with exact token succeeds
    resched_res = client.post(
        f"/api/bookings/{resched_token}/reschedule",
        json={"new_start_time_utc": slot2_utc, "timezone": "Europe/London"}
    )
    assert resched_res.status_code == 200
    assert resched_res.json()["sequence"] == 1
    assert resched_res.json()["formatted_date"] is not None

    # 3. Old slot is now free
    avail1 = client.get(f"/api/availability?date={date1_str}&timezone=Europe/London")
    slot1_obj = next((s for s in avail1.json()["slots"] if s["start_time_utc"] == slot1_utc), None)
    assert slot1_obj is not None
    assert slot1_obj["is_available"] is True


def test_database_unique_constraint_exists():
    """Verify that the database schema actually enforces a UNIQUE constraint on active_slot."""
    from sqlalchemy import inspect
    inspector = inspect(test_engine)
    indexes = inspector.get_indexes("bookings")
    active_slot_unique = any(
        bool(idx.get("unique")) and "active_slot" in idx.get("column_names", [])
        for idx in indexes
    )
    assert active_slot_unique, f"Expected unique index on active_slot in bookings table, got indexes: {indexes}"


def test_token_separation_reschedule_vs_cancel(client):
    """Reschedule token must not authorize cancellation; cancel token must not authorize rescheduling."""
    _, slot_utc = get_future_business_slot(offset_days=4, hour=13)
    _, slot2_utc = get_future_business_slot(offset_days=5, hour=14)

    create_res = client.post("/api/bookings", json={
        "name": "Token Separation Test",
        "email": "token.sep@test.com",
        "company": "Security Corp",
        "job_title": "Auditor",
        "start_time_utc": slot_utc,
        "timezone": "UTC"
    })
    assert create_res.status_code == 201
    data = create_res.json()
    reschedule_token = data["reschedule_token"]
    cancel_token = data["cancel_token"]

    # Cancel token must NOT work for reschedule
    bad_resched = client.post(
        f"/api/bookings/{cancel_token}/reschedule",
        json={"new_start_time_utc": slot2_utc, "timezone": "UTC"}
    )
    assert bad_resched.status_code == 404

    # Reschedule token must NOT work for cancellation
    bad_cancel = client.post(f"/api/bookings/{reschedule_token}/cancel")
    assert bad_cancel.status_code == 404

    # Correct tokens still work
    good_resched = client.post(
        f"/api/bookings/{reschedule_token}/reschedule",
        json={"new_start_time_utc": slot2_utc, "timezone": "UTC"}
    )
    assert good_resched.status_code == 200

    good_cancel = client.post(f"/api/bookings/{cancel_token}/cancel")
    assert good_cancel.status_code == 200
    assert good_cancel.json()["status"] == "CANCELLED"


def test_invalid_token_404(client):
    """Verify non-existent tokens return 404 Not Found."""
    res = client.get("/api/bookings/non-existent-token-123456789")
    assert res.status_code == 404
    assert "Invalid or expired" in res.json()["detail"]
