import datetime
import logging
import secrets
import string
from typing import List, Optional, Tuple
from zoneinfo import ZoneInfo
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from app.config import settings
from app.models import Booking
from app.schemas import (
    AvailabilityResponse,
    BookingCreateRequest,
    BookingCreatedResponse,
    BookingDetailResponse,
    BookingResponse,
    CancelResponse,
    RescheduleRequest,
    SlotInfo
)
from app.services.email_service import is_smtp_configured, send_booking_confirmation_email, send_cancellation_email

logger = logging.getLogger("qguard.booking")


def generate_booking_reference() -> str:
    """Generate a readable, unique booking reference like 'TQ-849201'."""
    suffix = "".join(secrets.choice(string.digits) for _ in range(6))
    return f"TQ-{suffix}"


def generate_secure_token() -> str:
    """Generate a cryptographically secure, non-guessable URL-safe token (256-bit entropy)."""
    return secrets.token_urlsafe(32)


def get_business_slots_for_date(target_date: datetime.date, user_tz_name: str, db: Session) -> AvailabilityResponse:
    """
    Calculates 30-minute demo slots for a specific date in the organizer's business hours,
    converts them to the user's requested timezone, and checks real-time database availability.
    """
    try:
        user_tz = ZoneInfo(user_tz_name)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid timezone: '{user_tz_name}'"
        )

    organizer_tz = ZoneInfo(settings.ORGANIZER_TIMEZONE)
    utc_tz = ZoneInfo("UTC")
    now_utc = datetime.datetime.now(utc_tz)

    slots: List[SlotInfo] = []

    # Check if target date is within business days (default: Mon-Fri)
    if target_date.weekday() not in settings.BUSINESS_DAYS:
        return AvailabilityResponse(
            date=target_date.isoformat(),
            timezone=user_tz_name,
            organizer_timezone=settings.ORGANIZER_TIMEZONE,
            business_hours_start=settings.BUSINESS_HOURS_START,
            business_hours_end=settings.BUSINESS_HOURS_END,
            slots=[]
        )

    # Parse business hours in organizer timezone
    start_hour, start_minute = map(int, settings.BUSINESS_HOURS_START.split(":"))
    end_hour, end_minute = map(int, settings.BUSINESS_HOURS_END.split(":"))

    organizer_start_dt = datetime.datetime(
        target_date.year, target_date.month, target_date.day,
        start_hour, start_minute, tzinfo=organizer_tz
    )
    organizer_end_dt = datetime.datetime(
        target_date.year, target_date.month, target_date.day,
        end_hour, end_minute, tzinfo=organizer_tz
    )

    slot_delta = datetime.timedelta(minutes=settings.SLOT_DURATION_MINUTES)
    current_slot_start_org = organizer_start_dt

    # Pre-fetch all active bookings for this date range to minimize query load
    day_start_utc = organizer_start_dt.astimezone(utc_tz).replace(tzinfo=None)
    day_end_utc = organizer_end_dt.astimezone(utc_tz).replace(tzinfo=None)

    active_bookings = (
        db.query(Booking)
        .filter(
            Booking.start_time_utc >= day_start_utc - datetime.timedelta(hours=2),
            Booking.start_time_utc <= day_end_utc + datetime.timedelta(hours=2),
            Booking.status == "CONFIRMED"
        )
        .all()
    )
    booked_utc_set = {b.start_time_utc for b in active_bookings}

    while current_slot_start_org + slot_delta <= organizer_end_dt:
        current_slot_end_org = current_slot_start_org + slot_delta

        # Convert slot boundaries to UTC for consistent database comparison
        slot_start_utc = current_slot_start_org.astimezone(utc_tz)
        slot_end_utc = current_slot_end_org.astimezone(utc_tz)

        # Convert slot boundaries to user's local timezone for clean display
        slot_start_user = slot_start_utc.astimezone(user_tz)
        slot_end_user = slot_end_utc.astimezone(user_tz)

        # Determine slot state
        slot_naive_utc = slot_start_utc.replace(tzinfo=None)
        is_past = slot_start_utc <= now_utc
        is_already_booked = slot_naive_utc in booked_utc_set

        if is_past:
            slot_status = "PAST"
            is_available = False
        elif is_already_booked:
            slot_status = "BOOKED"
            is_available = False
        else:
            slot_status = "AVAILABLE"
            is_available = True

        slots.append(
            SlotInfo(
                start_time_utc=slot_start_utc.isoformat(),
                end_time_utc=slot_end_utc.isoformat(),
                start_time_local=slot_start_user.strftime("%I:%M %p"),
                end_time_local=slot_end_user.strftime("%I:%M %p"),
                formatted_date=slot_start_user.strftime("%A, %B %d, %Y"),
                is_available=is_available,
                status=slot_status
            )
        )

        current_slot_start_org += slot_delta

    return AvailabilityResponse(
        date=target_date.isoformat(),
        timezone=user_tz_name,
        organizer_timezone=settings.ORGANIZER_TIMEZONE,
        business_hours_start=settings.BUSINESS_HOURS_START,
        business_hours_end=settings.BUSINESS_HOURS_END,
        slots=slots
    )


def create_demo_booking(payload: BookingCreateRequest, db: Session) -> BookingCreatedResponse:
    """
    Creates a new demo booking with database-level concurrency protection against double booking.
    """
    # Normalize input UTC timestamp
    start_dt = payload.start_time_utc
    if start_dt.tzinfo is None:
        start_dt = start_dt.replace(tzinfo=datetime.timezone.utc)
    else:
        start_dt = start_dt.astimezone(datetime.timezone.utc)

    now_utc = datetime.datetime.now(datetime.timezone.utc)
    if start_dt <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot book a time slot in the past."
        )

    # Validate slot length & 30-min alignment
    if start_dt.minute not in (0, 30) or start_dt.second != 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Booking start time must be aligned to 30-minute intervals (e.g. :00 or :30)."
        )

    end_dt = start_dt + datetime.timedelta(minutes=settings.SLOT_DURATION_MINUTES)
    naive_start_utc = start_dt.replace(tzinfo=None)
    naive_end_utc = end_dt.replace(tzinfo=None)
    slot_str = naive_start_utc.strftime("%Y-%m-%d %H:%M:%S")

    # Database-level double-booking protection: INSERT and rely on UNIQUE(active_slot)
    try:
        booking_ref = generate_booking_reference()
        reschedule_tok = generate_secure_token()
        cancel_tok = generate_secure_token()

        new_booking = Booking(
            booking_reference=booking_ref,
            name=payload.name,
            email=payload.email,
            company=payload.company,
            job_title=payload.job_title,
            phone=payload.phone,
            start_time_utc=naive_start_utc,
            end_time_utc=naive_end_utc,
            timezone=payload.timezone,
            status="CONFIRMED",
            active_slot=slot_str,
            sequence=0,
            reschedule_token=reschedule_tok,
            cancel_token=cancel_tok,
        )

        db.add(new_booking)
        db.commit()
        db.refresh(new_booking)
        logger.info(f"Booking {booking_ref} created successfully for {new_booking.email} at {naive_start_utc}")

    except IntegrityError as ie:
        db.rollback()
        logger.warning(f"Database IntegrityError (race condition double-booking caught): {ie}")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This time slot has already been booked by another attendee. Please select a different slot."
        )
    except Exception as exc:
        db.rollback()
        logger.error(f"Database error during booking creation: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to complete booking due to a database error. Please try again."
        )

    # Send confirmation email after booking is fully confirmed and committed
    send_booking_confirmation_email(new_booking, is_reschedule=False)

    # Localized display strings
    user_tz = ZoneInfo(payload.timezone)
    local_start = start_dt.astimezone(user_tz)
    local_end = end_dt.astimezone(user_tz)

    msg = (
        "Demo session booked successfully. A confirmation email with calendar invitation has been dispatched."
        if is_smtp_configured()
        else "Demo session booked successfully. (Development mode: SMTP not configured; calendar invitation is ready for direct .ICS download below)."
    )

    return BookingCreatedResponse(
        booking_reference=new_booking.booking_reference,
        name=new_booking.name,
        email=new_booking.email,
        company=new_booking.company,
        job_title=new_booking.job_title,
        phone=new_booking.phone,
        start_time_utc=start_dt.isoformat(),
        end_time_utc=end_dt.isoformat(),
        start_time_local=local_start.strftime("%I:%M %p"),
        end_time_local=local_end.strftime("%I:%M %p"),
        formatted_date=local_start.strftime("%A, %B %d, %Y"),
        timezone=new_booking.timezone,
        status=new_booking.status,
        sequence=new_booking.sequence,
        created_at=new_booking.created_at.isoformat() if new_booking.created_at else datetime.datetime.now(datetime.timezone.utc).isoformat(),
        reschedule_token=new_booking.reschedule_token,
        cancel_token=new_booking.cancel_token,
        reschedule_url=f"{settings.FRONTEND_URL}/#manage?token={new_booking.reschedule_token}",
        cancel_url=f"{settings.FRONTEND_URL}/#manage?token={new_booking.cancel_token}",
        ics_download_url=f"/api/bookings/{new_booking.booking_reference}/ics",
        meeting_url=settings.DEMO_MEETING_URL,
        message=msg
    )


def get_booking_by_token(token: str, db: Session) -> BookingDetailResponse:
    """
    Lookup booking by either reschedule_token or cancel_token.
    Validates token validity and returns comprehensive details for management.
    """
    booking = (
        db.query(Booking)
        .filter(
            (Booking.reschedule_token == token) | (Booking.cancel_token == token)
        )
        .first()
    )

    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid or expired booking token. Please check your link or contact support."
        )

    user_tz = ZoneInfo(booking.timezone)
    utc_start = booking.start_time_utc.replace(tzinfo=datetime.timezone.utc)
    utc_end = booking.end_time_utc.replace(tzinfo=datetime.timezone.utc)

    local_start = utc_start.astimezone(user_tz)
    local_end = utc_end.astimezone(user_tz)

    is_confirmed = booking.status == "CONFIRMED"
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    is_in_future = utc_start > now_utc

    return BookingDetailResponse(
        booking_reference=booking.booking_reference,
        name=booking.name,
        email=booking.email,
        company=booking.company,
        job_title=booking.job_title,
        phone=booking.phone,
        start_time_utc=utc_start.isoformat(),
        end_time_utc=utc_end.isoformat(),
        start_time_local=local_start.strftime("%I:%M %p"),
        end_time_local=local_end.strftime("%I:%M %p"),
        formatted_date=local_start.strftime("%A, %B %d, %Y"),
        timezone=booking.timezone,
        status=booking.status,
        sequence=booking.sequence or 0,
        created_at=booking.created_at.isoformat() if booking.created_at else utc_start.isoformat(),
        reschedule_token=booking.reschedule_token,
        cancel_token=booking.cancel_token,
        reschedule_url=f"{settings.FRONTEND_URL}/#manage?token={booking.reschedule_token}",
        cancel_url=f"{settings.FRONTEND_URL}/#manage?token={booking.cancel_token}",
        ics_download_url=f"/api/bookings/{booking.booking_reference}/ics",
        meeting_url=settings.DEMO_MEETING_URL,
        can_reschedule=is_confirmed and is_in_future,
        can_cancel=is_confirmed and is_in_future
    )


def batch_lookup_bookings(tokens: List[str], db: Session) -> List[BookingDetailResponse]:
    """
    Lookup multiple bookings given a list of secure tokens (used by My Bookings view).
    """
    if not tokens:
        return []

    clean_tokens = [t.strip() for t in tokens if t and t.strip()]
    if not clean_tokens:
        return []

    bookings = (
        db.query(Booking)
        .filter(
            (Booking.reschedule_token.in_(clean_tokens)) | (Booking.cancel_token.in_(clean_tokens))
        )
        .order_by(Booking.start_time_utc.desc())
        .all()
    )

    results: List[BookingDetailResponse] = []
    now_utc = datetime.datetime.now(datetime.timezone.utc)

    for booking in bookings:
        user_tz = ZoneInfo(booking.timezone)
        utc_start = booking.start_time_utc.replace(tzinfo=datetime.timezone.utc)
        utc_end = booking.end_time_utc.replace(tzinfo=datetime.timezone.utc)
        local_start = utc_start.astimezone(user_tz)
        local_end = utc_end.astimezone(user_tz)

        is_confirmed = booking.status == "CONFIRMED"
        is_in_future = utc_start > now_utc

        results.append(
            BookingDetailResponse(
                booking_reference=booking.booking_reference,
                name=booking.name,
                email=booking.email,
                company=booking.company,
                job_title=booking.job_title,
                phone=booking.phone,
                start_time_utc=utc_start.isoformat(),
                end_time_utc=utc_end.isoformat(),
                start_time_local=local_start.strftime("%I:%M %p"),
                end_time_local=local_end.strftime("%I:%M %p"),
                formatted_date=local_start.strftime("%A, %B %d, %Y"),
                timezone=booking.timezone,
                status=booking.status,
                sequence=booking.sequence or 0,
                created_at=booking.created_at.isoformat() if booking.created_at else utc_start.isoformat(),
                reschedule_token=booking.reschedule_token,
                cancel_token=booking.cancel_token,
                reschedule_url=f"{settings.FRONTEND_URL}/#manage?token={booking.reschedule_token}",
                cancel_url=f"{settings.FRONTEND_URL}/#manage?token={booking.cancel_token}",
                ics_download_url=f"/api/bookings/{booking.booking_reference}/ics",
                meeting_url=settings.DEMO_MEETING_URL,
                can_reschedule=is_confirmed and is_in_future,
                can_cancel=is_confirmed and is_in_future
            )
        )

    return results


def reschedule_demo_booking(token: str, payload: RescheduleRequest, db: Session) -> BookingResponse:
    """
    Reschedule an existing booking to a new available time slot.
    Releases previous slot atomically, updates record, and increments calendar sequence.
    """
    booking = (
        db.query(Booking)
        .filter(Booking.reschedule_token == token)
        .first()
    )

    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid or expired reschedule token."
        )

    if booking.status == "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot reschedule a cancelled booking. Please book a new demo instead."
        )

    # Normalize new UTC timestamp
    new_start_dt = payload.new_start_time_utc
    if new_start_dt.tzinfo is None:
        new_start_dt = new_start_dt.replace(tzinfo=datetime.timezone.utc)
    else:
        new_start_dt = new_start_dt.astimezone(datetime.timezone.utc)

    now_utc = datetime.datetime.now(datetime.timezone.utc)
    if new_start_dt <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot reschedule to a time slot in the past."
        )

    if new_start_dt.minute not in (0, 30) or new_start_dt.second != 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reschedule slot must align to a 30-minute interval."
        )

    new_end_dt = new_start_dt + datetime.timedelta(minutes=settings.SLOT_DURATION_MINUTES)
    naive_new_start_utc = new_start_dt.replace(tzinfo=None)
    naive_new_end_utc = new_end_dt.replace(tzinfo=None)
    new_slot_str = naive_new_start_utc.strftime("%Y-%m-%d %H:%M:%S")

    # Atomic update: UNIQUE(active_slot) prevents double-booking the new slot
    try:
        booking.start_time_utc = naive_new_start_utc
        booking.end_time_utc = naive_new_end_utc
        booking.active_slot = new_slot_str
        booking.sequence = (booking.sequence or 0) + 1
        if payload.timezone:
            booking.timezone = payload.timezone

        db.commit()
        db.refresh(booking)
        logger.info(f"Booking {booking.booking_reference} successfully rescheduled to {naive_new_start_utc} (sequence: {booking.sequence})")

    except IntegrityError as ie:
        db.rollback()
        logger.warning(f"IntegrityError while rescheduling: {ie}")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The selected reschedule slot is already booked. Please select another slot."
        )
    except Exception as exc:
        db.rollback()
        logger.error(f"Error while rescheduling booking {booking.booking_reference}: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to reschedule booking due to database error."
        )

    # Send updated confirmation email
    send_booking_confirmation_email(booking, is_reschedule=True)

    user_tz = ZoneInfo(booking.timezone)
    local_start = new_start_dt.astimezone(user_tz)
    local_end = new_end_dt.astimezone(user_tz)

    return BookingResponse(
        booking_reference=booking.booking_reference,
        name=booking.name,
        email=booking.email,
        company=booking.company,
        job_title=booking.job_title,
        phone=booking.phone,
        start_time_utc=new_start_dt.isoformat(),
        end_time_utc=new_end_dt.isoformat(),
        start_time_local=local_start.strftime("%I:%M %p"),
        end_time_local=local_end.strftime("%I:%M %p"),
        formatted_date=local_start.strftime("%A, %B %d, %Y"),
        timezone=booking.timezone,
        status=booking.status,
        sequence=booking.sequence,
        created_at=booking.created_at.isoformat() if booking.created_at else new_start_dt.isoformat()
    )


def cancel_demo_booking(token: str, db: Session) -> CancelResponse:
    """
    Cancel an existing booking, marking status as CANCELLED and freeing the slot immediately.
    Requires the dedicated cancellation token.
    """
    booking = (
        db.query(Booking)
        .filter(Booking.cancel_token == token)
        .first()
    )

    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid or expired cancellation token."
        )

    if booking.status == "CANCELLED":
        return CancelResponse(
            booking_reference=booking.booking_reference,
            status="CANCELLED",
            message="This booking was already cancelled.",
            cancelled_at=datetime.datetime.now(datetime.timezone.utc).isoformat()
        )

    try:
        booking.status = "CANCELLED"
        booking.active_slot = None
        db.commit()
        db.refresh(booking)
        logger.info(f"Booking {booking.booking_reference} marked as CANCELLED and active slot released.")
    except Exception as exc:
        db.rollback()
        logger.error(f"Error cancelling booking {booking.booking_reference}: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database error while processing cancellation."
        )

    # Send cancellation email with cancellation .ics
    send_cancellation_email(booking)

    return CancelResponse(
        booking_reference=booking.booking_reference,
        status="CANCELLED",
        message="Your demo booking has been successfully cancelled and the time slot has been released.",
        cancelled_at=datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
