import logging
from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from app.config import settings

logger = logging.getLogger("qguard.database")

Base = declarative_base()

def _create_db_engine(db_url: str):
    engine_kwargs = {"pool_pre_ping": True}
    if db_url.startswith("sqlite"):
        engine_kwargs["connect_args"] = {"check_same_thread": False}
    else:
        engine_kwargs["pool_size"] = 10
        engine_kwargs["max_overflow"] = 20
        engine_kwargs["pool_recycle"] = 3600
    return create_engine(db_url, **engine_kwargs)

try:
    engine = _create_db_engine(settings.DATABASE_URL)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
except Exception as e:
    logger.warning(f"Could not connect to {settings.DATABASE_URL}, falling back to SQLite: {e}")
    fallback_url = "sqlite:///./qguard_dev.db"
    engine = _create_db_engine(fallback_url)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that provides a transactional database session per request.
    Ensures session is closed cleanly after response completion.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """
    Initialize database schema (creates tables if they do not exist).
    Attempts primary engine first, and falls back to local SQLite if MySQL is unreachable.
    """
    global engine, SessionLocal
    try:
        logger.info(f"Initializing database tables on {engine.url}...")
        # Test connection
        with engine.connect() as conn:
            Base.metadata.create_all(bind=engine)
        logger.info("Database tables initialized successfully.")
    except Exception as exc:
        logger.warning(
            f"Primary database connection ({engine.url}) failed ({exc}). "
            "Switching automatically to local SQLite fallback database: sqlite:///./qguard_dev.db"
        )
        fallback_url = "sqlite:///./qguard_dev.db"
        engine = _create_db_engine(fallback_url)
        SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
        Base.metadata.create_all(bind=engine)
        logger.info("Fallback SQLite database initialized successfully.")
