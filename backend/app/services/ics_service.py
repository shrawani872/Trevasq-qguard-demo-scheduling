import datetime
from icalendar import Calendar, Event, vCalAddress, vText
from app.config import settings
from app.models import Booking


def generate_ics_calendar(booking: Booking, is_cancellation: bool = False, sequence: int = None) -> bytes:
    """
    Generate an RFC 5545 compliant iCalendar (.ics) byte payload for the demo booking.
    Includes Organizer, Attendee, UTC timestamps, meeting URLs, sequence tracking,
    and Microsoft Outlook CDO compatibility properties.
    """
    cal = Calendar()
    cal.add("prodid", "-//TrevasQ Quantum Solutions//QGuard Demo Scheduler//EN")
    cal.add("version", "2.0")
    cal.add("calscale", "GREGORIAN")
    method = "CANCEL" if is_cancellation else "REQUEST"
    cal.add("method", method)

    event = Event()
    # Stable UID based on unique booking reference ensures Outlook & Apple update existing event
    event.add("uid", f"qguard-demo-{booking.booking_reference}@trevasq.com")
    event.add("dtstamp", datetime.datetime.now(datetime.timezone.utc))
    
    seq_num = sequence if sequence is not None else getattr(booking, "sequence", 0)
    event.add("sequence", seq_num)

    # Ensure timestamps are UTC-aware datetime
    start_utc = booking.start_time_utc
    if start_utc.tzinfo is None:
        start_utc = start_utc.replace(tzinfo=datetime.timezone.utc)
    
    end_utc = booking.end_time_utc
    if end_utc.tzinfo is None:
        end_utc = end_utc.replace(tzinfo=datetime.timezone.utc)

    event.add("dtstart", start_utc)
    event.add("dtend", end_utc)

    summary_prefix = "[CANCELLED] " if is_cancellation else ""
    event.add("summary", f"{summary_prefix}QGuard Interactive Product Demo | TrevasQ Quantum Solutions")

    # Management URLs
    reschedule_url = f"{settings.FRONTEND_URL}/#manage?token={booking.reschedule_token}"
    cancel_url = f"{settings.FRONTEND_URL}/#manage?token={booking.cancel_token}"

    description_text = (
        f"Thank you for scheduling an interactive demo of QGuard - Post-Quantum Cryptography & Zero-Trust Defense.\n\n"
        f"Attendee: {booking.name} ({booking.company} - {booking.job_title})\n"
        f"Booking Reference: {booking.booking_reference}\n"
        f"Meeting Link: {settings.DEMO_MEETING_URL}\n\n"
        f"Need to make adjustments?\n"
        f"- Reschedule Slot: {reschedule_url}\n"
        f"- Cancel Demo: {cancel_url}\n\n"
        f"TrevasQ Quantum Solutions - Securing the Post-Quantum Era."
    )
    event.add("description", description_text)
    event.add("location", vText(settings.DEMO_MEETING_URL))
    event.add("status", "CANCELLED" if is_cancellation else "CONFIRMED")
    event.add("class", "PUBLIC")
    event.add("priority", 5)

    # Outlook Microsoft CDO compatibility flags
    if is_cancellation:
        event.add("transp", "TRANSPARENT")
        event.add("x-microsoft-cdo-busystatus", "FREE")
        event.add("x-microsoft-cdo-intendedstatus", "FREE")
    else:
        event.add("transp", "OPAQUE")
        event.add("x-microsoft-cdo-busystatus", "BUSY")
        event.add("x-microsoft-cdo-intendedstatus", "BUSY")

    # Organizer setup
    organizer = vCalAddress(f"MAILTO:{settings.ORGANIZER_EMAIL}")
    organizer.params["cn"] = vText(settings.ORGANIZER_NAME)
    organizer.params["role"] = vText("CHAIR")
    event["organizer"] = organizer

    # Attendee setup
    attendee = vCalAddress(f"MAILTO:{booking.email}")
    attendee.params["cn"] = vText(booking.name)
    attendee.params["role"] = vText("REQ-PARTICIPANT")
    attendee.params["partstat"] = "DECLINED" if is_cancellation else "ACCEPTED"
    attendee.params["rsvp"] = "FALSE" if is_cancellation else "TRUE"
    attendee.params["cutype"] = vText("INDIVIDUAL")
    event.add("attendee", attendee, encode=0)

    cal.add_component(event)
    return cal.to_ical()
