import datetime
from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    Index,
    func
)
from app.database import Base


class Booking(Base):
    """
    SQLAlchemy ORM Model representing an appointment/demo booking.
    """
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    booking_reference = Column(String(20), unique=True, nullable=False, index=True)
    
    # Visitor Details
    name = Column(String(100), nullable=False)
    email = Column(String(255), nullable=False, index=True)
    company = Column(String(100), nullable=False)
    job_title = Column(String(100), nullable=False)
    phone = Column(String(30), nullable=True)

    # Time & Schedule (Stored strictly in UTC)
    start_time_utc = Column(DateTime, nullable=False, index=True)
    end_time_utc = Column(DateTime, nullable=False)
    timezone = Column(String(64), nullable=False, default="UTC")

    # Status: 'CONFIRMED', 'CANCELLED', 'RESCHEDULED'
    status = Column(String(20), nullable=False, default="CONFIRMED", index=True)

    # Active Slot Constraint:
    # Stored as 'YYYY-MM-DD HH:MM:SS' string when status is 'CONFIRMED'.
    # When status is 'CANCELLED', set to NULL.
    # Because SQL UNIQUE permits multiple NULL values, this allows multiple historical
    # cancelled records for a slot while strictly forbidding two active CONFIRMED bookings.
    active_slot = Column(String(64), unique=True, nullable=True, index=True)

    # RFC 5545 Calendar Sequence (incremented on each reschedule for Outlook / Apple Cal update sync)
    sequence = Column(Integer, nullable=False, default=0)

    # Cryptographically Secure Authorization Tokens
    reschedule_token = Column(String(64), unique=True, nullable=False, index=True)
    cancel_token = Column(String(64), unique=True, nullable=False, index=True)

    # Audit Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    __table_args__ = (
        Index("ix_active_slot_status", "start_time_utc", "status"),
    )

    def __repr__(self):
        return f"<Booking(id={self.id}, ref={self.booking_reference}, email='{self.email}', start='{self.start_time_utc}', status='{self.status}', seq={self.sequence})>"
