import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Booking
from app.schemas import (
    AvailabilityResponse,
    BatchLookupRequest,
    BookingCreateRequest,
    BookingCreatedResponse,
    BookingDetailResponse,
    BookingResponse,
    CancelResponse,
    RescheduleRequest
)
from app.services.booking_service import (
    batch_lookup_bookings,
    cancel_demo_booking,
    create_demo_booking,
    get_business_slots_for_date,
    get_booking_by_token,
    reschedule_demo_booking
)
from app.services.ics_service import generate_ics_calendar

router = APIRouter()


@router.get("/health", summary="Service Health Check")
def health_check():
    """Health check endpoint for Docker and monitoring."""
    return {"status": "ok", "service": "QGuard Demo Scheduling API", "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat()}


@router.get(
    "/availability",
    response_model=AvailabilityResponse,
    summary="Query Available Demo Slots"
)
def get_availability(
    date: str = Query(..., description="Target date in YYYY-MM-DD format", examples=["2026-09-01"]),
    timezone: str = Query("America/New_York", description="User IANA timezone", examples=["America/New_York", "Europe/London", "UTC"]),
    db: Session = Depends(get_db)
):
    """
    Returns available 30-minute business slots for a given date, converted to the user's timezone.
    Already booked or past slots are flagged with is_available=False.
    """
    try:
        target_date = datetime.date.fromisoformat(date)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid date format. Please use YYYY-MM-DD."
        )

    return get_business_slots_for_date(target_date, timezone, db)


@router.post(
    "/bookings",
    response_model=BookingCreatedResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create Demo Booking"
)
def create_booking(
    payload: BookingCreateRequest,
    db: Session = Depends(get_db)
):
    """
    Creates a new demo booking.
    - Validates visitor details (Name, Work Email, Company, Job Title).
    - Prevents double booking via database UNIQUE constraint on active_slot.
    - Generates non-guessable secure tokens for reschedule & cancellation.
    - Triggers email confirmation with attached .ics calendar invite.
    """
    return create_demo_booking(payload, db)


@router.post(
    "/bookings/batch-lookup",
    response_model=List[BookingDetailResponse],
    summary="Batch Lookup Bookings by Tokens"
)
def get_batch_bookings(
    payload: BatchLookupRequest,
    db: Session = Depends(get_db)
):
    """
    Look up multiple bookings by their management tokens for the 'My Bookings' view.
    """
    return batch_lookup_bookings(payload.tokens, db)


@router.get(
    "/bookings/{token}",
    response_model=BookingDetailResponse,
    summary="Lookup Booking by Secure Token"
)
def get_booking_details(
    token: str,
    db: Session = Depends(get_db)
):
    """
    Inspects booking details using a cryptographically secure reschedule or cancellation token.
    """
    return get_booking_by_token(token, db)


@router.post(
    "/bookings/{token}/reschedule",
    response_model=BookingResponse,
    summary="Reschedule Booking"
)
def reschedule_booking(
    token: str,
    payload: RescheduleRequest,
    db: Session = Depends(get_db)
):
    """
    Reschedules an existing booking to a new available slot.
    - Releases previous slot atomically.
    - Validates new slot availability.
    - Dispatches updated confirmation email & .ics.
    """
    return reschedule_demo_booking(token, payload, db)


@router.post(
    "/bookings/{token}/cancel",
    response_model=CancelResponse,
    summary="Cancel Booking"
)
def cancel_booking(
    token: str,
    db: Session = Depends(get_db)
):
    """
    Cancels an existing booking.
    - Marks status as CANCELLED.
    - Releases the slot immediately.
    - Dispatches cancellation notice with calendar cancellation .ics.
    """
    return cancel_demo_booking(token, db)


@router.get(
    "/bookings/{booking_reference}/ics",
    summary="Download Calendar Invitation (.ics)"
)
def download_ics(
    booking_reference: str,
    db: Session = Depends(get_db)
):
    """
    Directly downloads the RFC 5545 .ics calendar invite for import into Google Calendar, Outlook, Apple Calendar.
    """
    booking = db.query(Booking).filter(Booking.booking_reference == booking_reference).first()
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking reference not found."
        )

    is_canc = (booking.status == "CANCELLED")
    ics_content = generate_ics_calendar(booking, is_cancellation=is_canc)
    
    filename = f"qguard-demo-{booking.booking_reference}{'-cancelled' if is_canc else ''}.ics"
    method_str = "CANCEL" if is_canc else "REQUEST"
    
    return Response(
        content=ics_content,
        media_type=f"text/calendar; charset=utf-8; method={method_str}",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Type": f"text/calendar; charset=utf-8; method={method_str}"
        }
    )
