"""
API Router Package.
"""
from fastapi import APIRouter
from app.api.routes import router as booking_router

api_router = APIRouter()
api_router.include_router(booking_router, tags=["Bookings"])
