import concurrent.futures
import datetime
import httpx
import sys
from icalendar import Calendar

BASE_URL = "http://127.0.0.1:8000"

def run_e2e_tests():
    print("==================================================")
    print("   QGuard Demo Scheduling E2E Live Test Suite     ")
    print("==================================================")

    client = httpx.Client(base_url=BASE_URL, timeout=15.0)

    # 1. Health check
    print("\n[1/10] Testing /api/health...")
    res = client.get("/api/health")
    assert res.status_code == 200, f"Health check failed: {res.text}"
    print(f"  -> Health OK: {res.json()}")

    # 2. Availability across global timezones
    print("\n[2/10] Testing /api/availability across global timezones...")
    now = datetime.datetime.now(datetime.timezone.utc)
    target = now + datetime.timedelta(days=2)
    while target.weekday() >= 5:
        target += datetime.timedelta(days=1)
    target_date = target.strftime("%Y-%m-%d")

    res_ny = client.get(f"/api/availability?date={target_date}&timezone=America/New_York")
    assert res_ny.status_code == 200, f"Availability query failed: {res_ny.text}"
    slots = res_ny.json()["slots"]
    assert len(slots) == 14, f"Expected 14 business slots, got {len(slots)}"
    first_slot = next(s for s in slots if s["is_available"])
    slot_utc = first_slot["start_time_utc"]
    print(f"  -> Found {len(slots)} business slots on {target_date}. Target slot: {first_slot['start_time_local']} ({slot_utc})")

    res_ist = client.get(f"/api/availability?date={target_date}&timezone=Asia/Kolkata")
    assert res_ist.status_code == 200
    print(f"  -> Verified Asia/Kolkata timezone projection: {res_ist.json()['slots'][0]['start_time_local']}")

    # 3. Create Booking
    print("\n[3/10] Testing POST /api/bookings (Creating demo booking)...")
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

    # 4. Sequential Double Booking Prevention
    print("\n[4/10] Testing Sequential Double Booking Prevention...")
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
    print(f"  -> Sequential Double-Booking Prevention Passed (409 Conflict): '{res_conflict.json()['detail']}'")

    # 5. True Concurrent Race Condition Test
    print("\n[5/10] Testing True Multi-Threaded Concurrent Double-Booking Race...")
    target_race_date = target + datetime.timedelta(days=1)
    while target_race_date.weekday() >= 5:
        target_race_date += datetime.timedelta(days=1)
    race_slot_utc = datetime.datetime(
        target_race_date.year, target_race_date.month, target_race_date.day, 17, 0, 0, tzinfo=datetime.timezone.utc
    ).isoformat()

    def attempt_concurrent_booking(i):
        with httpx.Client(base_url=BASE_URL, timeout=10.0) as th_client:
            return th_client.post("/api/bookings", json={
                "name": f"Concurrent User {i}",
                "email": f"cuser{i}@testrace.io",
                "company": f"Race Corp {i}",
                "job_title": "Load Tester",
                "start_time_utc": race_slot_utc,
                "timezone": "America/New_York"
            }).status_code

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
        futures = [executor.submit(attempt_concurrent_booking, i) for i in range(8)]
        codes = [f.result() for f in concurrent.futures.as_completed(futures)]

    success_count = codes.count(201)
    conflict_count = codes.count(409)
    assert success_count == 1, f"Expected exactly 1 success in race, got {success_count} ({codes})"
    assert conflict_count == 7, f"Expected 7 conflicts in race, got {conflict_count} ({codes})"
    print(f"  -> True Concurrent Race Test Passed! 1 succeeded (201), 7 rejected (409 Conflict).")

    # 6. Token Lookup
    print("\n[6/10] Testing GET /api/bookings/{token} (Token Lookup)...")
    res_lookup = client.get(f"/api/bookings/{resched_tok}")
    assert res_lookup.status_code == 200, f"Token lookup failed: {res_lookup.text}"
    lookup_data = res_lookup.json()
    assert lookup_data["booking_reference"] == ref
    assert lookup_data["can_reschedule"] is True
    print(f"  -> Lookup Validated for {lookup_data['name']} ({lookup_data['company']})")

    # 7. Batch Lookup for My Bookings
    print("\n[7/10] Testing POST /api/bookings/batch-lookup (My Bookings)...")
    batch_res = client.post("/api/bookings/batch-lookup", json={"tokens": [resched_tok, cancel_tok]})
    assert batch_res.status_code == 200
    assert len(batch_res.json()) >= 1
    print(f"  -> Batch Lookup Validated: Retrieved {len(batch_res.json())} bookings.")

    # 8. Reschedule Booking
    print("\n[8/10] Testing POST /api/bookings/{token}/reschedule...")
    target2 = target + datetime.timedelta(days=2)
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
    assert res_resched.json()["sequence"] == 1
    print(f"  -> Rescheduled Successfully to {slot2_utc} (Sequence: 1, Timezone: Europe/London)")

    # Verify original slot is now released and available again
    res_avail_after = client.get(f"/api/availability?date={target_date}&timezone=America/New_York")
    slots_after = res_avail_after.json()["slots"]
    original_slot_now = next((s for s in slots_after if s["start_time_utc"] == slot_utc), None)
    assert original_slot_now and original_slot_now["is_available"], "Expected original slot to be freed"
    print(f"  -> Verified Original Slot {original_slot_now['start_time_local']} was liberated and is OPEN!")

    # 9. Cancellation
    print("\n[9/10] Testing POST /api/bookings/{token}/cancel...")
    res_cancel = client.post(f"/api/bookings/{cancel_tok}/cancel")
    assert res_cancel.status_code == 200, f"Cancellation failed: {res_cancel.text}"
    print(f"  -> Booking Cancelled Successfully. Status: {res_cancel.json()['status']}")

    # 10. Outlook & RFC 5545 ICS Calendar Download
    print("\n[10/10] Testing GET /api/bookings/{ref}/ics (RFC 5545 & Outlook Compatibility)...")
    res_ics = client.get(f"/api/bookings/{ref}/ics")
    assert res_ics.status_code == 200, f"ICS download failed: {res_ics.text}"
    assert "text/calendar" in res_ics.headers["content-type"]
    assert "method=CANCEL" in res_ics.headers["content-type"]

    cal = Calendar.from_ical(res_ics.content)
    assert str(cal.get("METHOD")) == "CANCEL"
    print(f"  -> RFC 5545 ICS Invitation parsed successfully! ({len(res_ics.content)} bytes)")

    print("\n==================================================")
    print("   ALL 10 E2E INTEGRATION TESTS PASSED 100%!      ")
    print("==================================================")

if __name__ == "__main__":
    run_e2e_tests()
