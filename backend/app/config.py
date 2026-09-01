import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """
    Application Settings loaded from Environment Variables and/or .env file.
    """
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    APP_NAME: str = "QGuard Demo Scheduling API"
    APP_ENV: str = "development"
    DEBUG: bool = True

    # Database Configuration (PostgreSQL for production; SQLite only when explicitly configured)
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg2://qguard_user:qguard_pass@localhost:5432/qguard_db"
    )

    # Business Hours & Booking Constraints
    BUSINESS_HOURS_START: str = "10:00"  # HH:MM
    BUSINESS_HOURS_END: str = "17:00"    # HH:MM
    BUSINESS_DAYS: List[int] = [0, 1, 2, 3, 4]  # 0=Monday, 4=Friday
    SLOT_DURATION_MINUTES: int = 30
    ORGANIZER_TIMEZONE: str = "America/New_York"  # TrevasQ Headquarters

    # Organizer Details for Notifications & Calendar Invitations
    ORGANIZER_NAME: str = "TrevasQ Quantum Solutions"
    ORGANIZER_EMAIL: str = "demos@trevasq.com"
    DEMO_MEETING_URL: str = "https://meet.trevasq.com/qguard-demo-room"

    # Frontend URL (for reschedule and cancellation link generation)
    FRONTEND_URL: str = "http://localhost:5173"

    # Email / SMTP Configuration
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "demos@trevasq.com"
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False

    # CORS Configuration
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
        "*"
    ]


settings = Settings()
