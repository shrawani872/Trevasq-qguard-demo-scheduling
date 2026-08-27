import datetime
import pytest
from fastapi.testclient import TestClient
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
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_availability_business_hours(client):
    date_str, _ = get_future_business_slot()
    response = client.get(f"/api/availability?date={date_str}&timezone=America/New_York")
    assert response.status_code == 200
    data = response.json()
    assert data["date"] == date_str
    assert data["timezone"] == "America/New_York"
    assert len(data["slots"]) > 0
    first_slot = data["slots"][0]
    assert "start_time_local" in first_slot
    assert "end_time_local" in first_slot
    assert first_slot["is_available"] is True


def test_availability_weekend_empty(client):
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


def test_double_booking_prevention(client):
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


def test_validation_errors(client):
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


def test_reschedule_flow(client):
    _, slot1_utc = get_future_business_slot(offset_days=3, hour=14)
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

    # Verify lookup by token
    lookup_res = client.get(f"/api/bookings/{reschedule_token}")
    assert lookup_res.status_code == 200
    assert lookup_res.json()["name"] == "Charles Xavier"
    assert lookup_res.json()["can_reschedule"] is True

    # Reschedule to slot2
    reschedule_res = client.post(
        f"/api/bookings/{reschedule_token}/reschedule",
        json={"new_start_time_utc": slot2_utc, "timezone": "America/Chicago"}
    )
    assert reschedule_res.status_code == 200
    resched_data = reschedule_res.json()
    assert resched_data["timezone"] == "America/Chicago"


def test_cancel_flow(client):
    date_str, slot_utc = get_future_business_slot(offset_days=5, hour=11)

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
    cancelled_slot = next((s for s in slots if "11:00" in s["start_time_local"] or "11:00" in s["start_time_utc"]), None)
    if cancelled_slot:
        assert cancelled_slot["is_available"] is True


def test_ics_download(client):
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
    assert ics_res.headers["content-type"].startswith("text/calendar")
    assert b"BEGIN:VCALENDAR" in ics_res.content
    assert b"BEGIN:VEVENT" in ics_res.content
    assert b"TrevasQ" in ics_res.content
    assert b"END:VCALENDAR" in ics_res.content


def test_invalid_token_404(client):
    res = client.get("/api/bookings/non-existent-token-123456789")
    assert res.status_code == 404
    assert "Invalid or expired" in res.json()["detail"]
