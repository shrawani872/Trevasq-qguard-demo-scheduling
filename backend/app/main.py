import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from app.api import api_router
from app.config import settings
from app.database import init_db

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("qguard.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan handler to perform startup DB schema checks and shutdown cleanup.
    """
    logger.info(f"Starting {settings.APP_NAME} in {settings.APP_ENV} mode...")
    try:
        init_db()
        logger.info("Database initialized successfully.")
    except Exception as exc:
        logger.error(f"Error during DB initialization: {exc}")
    yield
    logger.info("Shutting down QGuard API service.")


app = FastAPI(
    title="QGuard Demo Scheduling API",
    description=(
        "Enterprise REST API for scheduling, rescheduling, and cancelling "
        "QGuard Post-Quantum Cybersecurity interactive product demos for TrevasQ Quantum Solutions."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# Configure Cross-Origin Resource Sharing (CORS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """
    Custom validation error handler providing clear, human-readable error messages.
    """
    errors = []
    for err in exc.errors():
        field = " -> ".join(str(loc) for loc in err.get("loc", []))
        msg = err.get("msg", "Validation error")
        errors.append(f"{field}: {msg}")
    
    logger.warning(f"Validation error on {request.url.path}: {errors}")
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "detail": "Input validation failed. Please check the submitted fields.",
            "errors": errors
        }
    )


@app.get("/", tags=["Root"])
def root():
    return {
        "service": "QGuard Demo Scheduling System API",
        "organization": "TrevasQ Quantum Solutions",
        "status": "operational",
        "docs": "/docs"
    }


# Mount API Routes under /api prefix
app.include_router(api_router, prefix="/api")
