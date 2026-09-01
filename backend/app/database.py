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


engine = _create_db_engine(settings.DATABASE_URL)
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


def _run_migrations(db_engine):
    """Ensure newly added columns and unique index exist in older database tables."""
    from sqlalchemy import text, inspect
    try:
        with db_engine.connect() as conn:
            inspector = inspect(db_engine)
            if "bookings" not in inspector.get_table_names():
                return

            columns = [c["name"] for c in inspector.get_columns("bookings")]
            db_url = str(db_engine.url)
            is_sqlite = db_url.startswith("sqlite")
            is_postgres = "postgresql" in db_url or "postgres" in db_url

            if "active_slot" not in columns:
                logger.info("Migrating bookings table: adding 'active_slot' column...")
                conn.execute(text("ALTER TABLE bookings ADD COLUMN active_slot VARCHAR(64)"))
                conn.commit()

                if is_sqlite:
                    backfill_sql = (
                        "UPDATE bookings SET active_slot = strftime('%Y-%m-%d %H:%M:%S', start_time_utc) "
                        "WHERE status = 'CONFIRMED' AND active_slot IS NULL"
                    )
                elif is_postgres:
                    backfill_sql = (
                        "UPDATE bookings SET active_slot = TO_CHAR(start_time_utc, 'YYYY-MM-DD HH24:MI:SS') "
                        "WHERE status = 'CONFIRMED' AND active_slot IS NULL"
                    )
                else:
                    backfill_sql = (
                        "UPDATE bookings SET active_slot = DATE_FORMAT(start_time_utc, '%Y-%m-%d %H:%i:%s') "
                        "WHERE status = 'CONFIRMED' AND active_slot IS NULL"
                    )
                conn.execute(text(backfill_sql))
                conn.commit()

            try:
                if is_sqlite:
                    conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_bookings_active_slot ON bookings (active_slot)"))
                else:
                    indexes = [idx["name"] for idx in inspector.get_indexes("bookings")]
                    if "ix_bookings_active_slot" not in indexes:
                        conn.execute(text("CREATE UNIQUE INDEX ix_bookings_active_slot ON bookings (active_slot)"))
                conn.commit()
            except Exception as idx_err:
                logger.debug(f"Index creation notice: {idx_err}")

            if "sequence" not in columns:
                logger.info("Migrating bookings table: adding 'sequence' column...")
                if is_postgres:
                    conn.execute(text("ALTER TABLE bookings ADD COLUMN sequence INTEGER DEFAULT 0 NOT NULL"))
                else:
                    conn.execute(text("ALTER TABLE bookings ADD COLUMN sequence INTEGER DEFAULT 0 NOT NULL"))
                conn.commit()
    except Exception as e:
        logger.warning(f"Schema migration note: {e}")


def init_db():
    """Initialize database schema (creates tables if they do not exist)."""
    logger.info(f"Initializing database tables on {engine.url}...")
    Base.metadata.create_all(bind=engine)
    _run_migrations(engine)
    logger.info("Database tables initialized successfully.")
