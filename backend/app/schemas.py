import re
from datetime import datetime
from typing import List, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class VisitorDetails(BaseModel):
    """
    Visitor contact and organizational details for demo scheduling.
    """
    name: str = Field(
        ...,
        min_length=2,
        max_length=100,
        description="Full name of the demo attendee",
        examples=["Sarah Connor"]
    )
    email: EmailStr = Field(
        ...,
        description="Corporate work email address",
        examples=["s.connor@cyberdyne.com"]
    )
    company: str = Field(
        ...,
        min_length=2,
        max_length=100,
        description="Company or Organization name",
        examples=["Cyberdyne Systems"]
    )
    job_title: str = Field(
        ...,
        min_length=2,
        max_length=100,
        description="Professional job title / role",
        examples=["Chief Information Security Officer"]
    )
    phone: Optional[str] = Field(
        None,
        max_length=30,
        description="Optional contact telephone number",
        examples=["+1 (555) 234-5678"]
    )

    @field_validator("name", "company", "job_title")
    @classmethod
    def strip_and_clean_strings(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or only whitespace")
        return cleaned

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if not v:
            return None
        cleaned = v.strip()
        if not cleaned:
            return None
        # Allow numbers, plus sign, spaces, hyphens, parentheses
        if not re.match(r"^\+?[\d\s\-\(\)\.]{7,30}$", cleaned):
            raise ValueError("Invalid phone number format. Include 7-30 numeric characters with optional symbols (+, -, ()).")
        return cleaned


class BookingCreateRequest(VisitorDetails):
    """
    Payload required to book a demo slot.
    """
    start_time_utc: datetime = Field(
        ...,
        description="Slot start time in UTC format (ISO 8601)",
        examples=["2026-09-01T14:00:00Z"]
    )
    timezone: str = Field(
        ...,
        description="IANA Timezone of the user for local display and calendar generation",
        examples=["America/New_York"]
    )

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, v: str) -> str:
        try:
            ZoneInfo(v)
            return v
        except (ZoneInfoNotFoundError, Exception):
            raise ValueError(f"Invalid IANA timezone string: '{v}'. Example: 'America/New_York', 'Europe/London', 'UTC'")


class SlotInfo(BaseModel):
    """
    Individual 30-minute demo slot with availability status and localized display strings.
    """
    start_time_utc: str
    end_time_utc: str
    start_time_local: str
    end_time_local: str
    formatted_date: str
    is_available: bool
    status: str = "AVAILABLE"  # "AVAILABLE", "BOOKED", "PAST"


class AvailabilityResponse(BaseModel):
    """
    Response listing available 30-minute booking slots for a requested date and timezone.
    """
    date: str
    timezone: str
    organizer_timezone: str
    business_hours_start: str
    business_hours_end: str
    slots: List[SlotInfo]


class BookingResponse(BaseModel):
    """
    Public booking information returned on retrieval or confirmation.
    """
    booking_reference: str
    name: str
    email: str
    company: str
    job_title: str
    phone: Optional[str] = None
    start_time_utc: str
    end_time_utc: str
    start_time_local: str
    end_time_local: str
    formatted_date: str
    timezone: str
    status: str
    sequence: int = 0
    created_at: str

    model_config = ConfigDict(from_attributes=True)


class BookingCreatedResponse(BookingResponse):
    """
    Extended response returned immediately upon booking creation, including secure management tokens.
    """
    reschedule_token: str
    cancel_token: str
    reschedule_url: str
    cancel_url: str
    ics_download_url: str
    meeting_url: str
    message: str


class BookingDetailResponse(BookingResponse):
    """
    Response when inspecting a booking via a secure token.
    """
    reschedule_token: str
    cancel_token: str
    reschedule_url: str
    cancel_url: str
    ics_download_url: str
    meeting_url: str
    can_reschedule: bool
    can_cancel: bool


class BatchLookupRequest(BaseModel):
    """
    Payload for fetching multiple bookings by tokens (used by My Bookings view).
    """
    tokens: List[str] = Field(..., max_length=50, description="List of secure tokens")


class RescheduleRequest(BaseModel):
    """
    Payload for rescheduling an existing booking to a new time slot.
    """
    new_start_time_utc: datetime = Field(
        ...,
        description="New requested start time in UTC format (ISO 8601)",
        examples=["2026-09-02T15:00:00Z"]
    )
    timezone: Optional[str] = Field(
        None,
        description="Optional updated user timezone",
        examples=["America/Chicago"]
    )

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        try:
            ZoneInfo(v)
            return v
        except (ZoneInfoNotFoundError, Exception):
            raise ValueError(f"Invalid IANA timezone string: '{v}'")


class CancelResponse(BaseModel):
    """
    Confirmation of booking cancellation.
    """
    booking_reference: str
    status: str
    message: str
    cancelled_at: str
