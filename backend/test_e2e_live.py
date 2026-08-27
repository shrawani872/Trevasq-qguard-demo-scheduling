import datetime
import httpx
import sys

BASE_URL = "http://127.0.0.1:8000"

def run_e2e_tests():
    print("==================================================")
    print("   QGuard Demo Scheduling E2E Live Test Suite     ")
    print("==================================================")

    client = httpx.Client(base_url=BASE_URL, timeout=10.0)

    # 1. Health check
    print("\n[1/8] Testing /api/health...")
    res = client.get("/api/health")
    assert res.status_code == 200, f"Health check failed: {res.text}"
    print(f"  -> Health OK: {res.json()}")

    # 2. Availability
    print("\n[2/8] Testing /api/availability...")
    # Find next weekday
    now = datetime.datetime.now(datetime.timezone.utc)
    target = now + datetime.timedelta(days=2)
    while target.weekday() >= 5:
        target += datetime.timedelta(days=1)
    target_date = target.strftime("%Y-%m-%d")

    res = client.get(f"/api/availability?date={target_date}&timezone=America/New_York")
    assert res.status_code == 200, f"Availability query failed: {res.text}"
    avail_data = res.json()
    slots = avail_data["slots"]
    assert len(slots) > 0, "Expected at least 1 slot"
    first_slot = next(s for s in slots if s["is_available"])
    slot_utc = first_slot["start_time_utc"]
    print(f"  -> Found {len(slots)} business slots on {target_date}. Target slot: {first_slot['start_time_local']} ({slot_utc})")

    # 3. Create Booking
    print("\n[3/8] Testing POST /api/bookings (Creating demo booking)...")
    payload = {
        "name": "Alex Mercer",
        "email": "a.mercer@gentek.com",
        "company": "Gentek Security Labs",
        "job_title": "Director of Quantum Threat Intelligence",
        "phone": "+1 (555) 919-2834",
        "start_time_utc": slot_utc,
        "timezone": "America/New_York"
    }
    res = client.post("/api/bookings", json=payload)
    assert res.status_code == 201, f"Booking creation failed: {res.text}"
    booking_data = res.json()
    ref = booking_data["booking_reference"]
    resched_tok = booking_data["reschedule_token"]
    cancel_tok = booking_data["cancel_token"]
    print(f"  -> Booking Created Successfully!")
    print(f"     Ref: {ref}")
    print(f"     Reschedule Token: {resched_tok[:12]}...")
    print(f"     Cancel Token: {cancel_tok[:12]}...")

    # 4. Double Booking Concurrency Protection
    print("\n[4/8] Testing Double Booking Prevention (Attempting to book the same slot)...")
    payload_duplicate = {
        "name": "Imposter User",
        "email": "imposter@competitor.com",
        "company": "Rival Tech",
        "job_title": "Observer",
        "start_time_utc": slot_utc,
        "timezone": "America/New_York"
    }
    res_conflict = client.post("/api/bookings", json=payload_duplicate)
    assert res_conflict.status_code == 409, f"Expected 409 Conflict, got {res_conflict.status_code}: {res_conflict.text}"
    print(f"  -> Double-Booking Prevention Passed! Correctly rejected with 409 Conflict:")
    print(f"     Detail: '{res_conflict.json()['detail']}'")

    # 5. Token Lookup
    print("\n[5/8] Testing GET /api/bookings/{token} (Token Lookup)...")
    res_lookup = client.get(f"/api/bookings/{resched_tok}")
    assert res_lookup.status_code == 200, f"Token lookup failed: {res_lookup.text}"
    lookup_data = res_lookup.json()
    assert lookup_data["booking_reference"] == ref
    assert lookup_data["can_reschedule"] is True
    print(f"  -> Lookup Validated for {lookup_data['name']} ({lookup_data['company']})")

    # 6. Reschedule Booking
    print("\n[6/8] Testing POST /api/bookings/{token}/reschedule...")
    # Pick a different slot
    target2 = target + datetime.timedelta(days=1)
    while target2.weekday() >= 5:
        target2 += datetime.timedelta(days=1)
    slot2_utc = datetime.datetime(
        target2.year, target2.month, target2.day, 16, 0, 0, tzinfo=datetime.timezone.utc
    ).isoformat()

    res_resched = client.post(
        f"/api/bookings/{resched_tok}/reschedule",
        json={"new_start_time_utc": slot2_utc, "timezone": "Europe/London"}
    )
    assert res_resched.status_code == 200, f"Reschedule failed: {res_resched.text}"
    print(f"  -> Rescheduled Successfully to {slot2_utc} (Timezone: Europe/London)")

    # Verify original slot is now released and available again
    res_avail_after = client.get(f"/api/availability?date={target_date}&timezone=America/New_York")
    slots_after = res_avail_after.json()["slots"]
    original_slot_now = next((s for s in slots_after if s["start_time_utc"] == slot_utc), None)
    assert original_slot_now and original_slot_now["is_available"], "Expected original slot to be freed"
    print(f"  -> Verified Original Slot {original_slot_now['start_time_local']} was liberated and is OPEN!")

    # 7. Cancellation
    print("\n[7/8] Testing POST /api/bookings/{token}/cancel...")
    res_cancel = client.post(f"/api/bookings/{cancel_tok}/cancel")
    assert res_cancel.status_code == 200, f"Cancellation failed: {res_cancel.text}"
    print(f"  -> Booking Cancelled Successfully. Status: {res_cancel.json()['status']}")

    # 8. ICS Calendar Download
    print("\n[8/8] Testing GET /api/bookings/{ref}/ics (Calendar .ics Download)...")
    res_ics = client.get(f"/api/bookings/{ref}/ics")
    assert res_ics.status_code == 200, f"ICS download failed: {res_ics.text}"
    assert b"BEGIN:VCALENDAR" in res_ics.content
    assert b"TrevasQ" in res_ics.content
    print(f"  -> RFC 5545 ICS Invitation Downloaded Successfully! ({len(res_ics.content)} bytes)")

    print("\n==================================================")
    print("   ALL 8 E2E INTEGRATION TESTS PASSED 100%!       ")
    print("==================================================")

if __name__ == "__main__":
    run_e2e_tests()
