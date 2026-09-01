import logging
import smtplib
from email.mime.base import MIMEBase
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email import encoders
from zoneinfo import ZoneInfo
from app.config import settings
from app.models import Booking
from app.services.ics_service import generate_ics_calendar

logger = logging.getLogger("qguard.email")


def is_smtp_configured() -> bool:
    """Check if real SMTP credentials have been provided in the environment."""
    return bool(settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_HOST.strip())


def _format_datetime_for_user(dt_utc, tz_str: str) -> str:
    """Format UTC datetime into human-friendly string in user's timezone."""
    try:
        user_tz = ZoneInfo(tz_str)
        local_dt = dt_utc.astimezone(user_tz) if dt_utc.tzinfo else dt_utc.replace(tzinfo=ZoneInfo("UTC")).astimezone(user_tz)
        return local_dt.strftime("%A, %B %d, %Y at %I:%M %p (%Z)")
    except Exception:
        return dt_utc.strftime("%Y-%m-%d %H:%M UTC")


def send_booking_confirmation_email(booking: Booking, is_reschedule: bool = False) -> bool:
    """
    Send an email confirmation with HTML layout, booking details, management links,
    and attached RFC 5545 .ics calendar invitation.
    Falls back to structured console logging when SMTP is unconfigured.
    """
    formatted_time_local = _format_datetime_for_user(booking.start_time_utc, booking.timezone)
    formatted_time_utc = booking.start_time_utc.strftime("%Y-%m-%d %H:%M UTC")
    
    reschedule_url = f"{settings.FRONTEND_URL}/#manage?token={booking.reschedule_token}"
    cancel_url = f"{settings.FRONTEND_URL}/#manage?token={booking.cancel_token}"

    subject_action = "Updated Demo Confirmation" if is_reschedule else "Demo Confirmed"
    subject = f"{subject_action}: QGuard Post-Quantum Security Demo (Ref: {booking.booking_reference})"

    # HTML Email Template
    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b0f19; color: #f3f4f6; margin: 0; padding: 20px; }}
        .card {{ max-width: 600px; margin: 0 auto; background: #111827; border: 1px solid #1f2937; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }}
        .header {{ background: linear-gradient(135deg, #083344 0%, #064e3b 100%); padding: 30px; border-bottom: 1px solid #06b6d4; }}
        .logo {{ font-size: 24px; font-weight: 800; color: #38bdf8; letter-spacing: -0.5px; }}
        .badge {{ display: inline-block; background: #0891b2; color: #fff; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; text-transform: uppercase; margin-top: 10px; }}
        .content {{ padding: 30px; }}
        .title {{ font-size: 20px; font-weight: 700; color: #f9fafb; margin-top: 0; }}
        .highlight-box {{ background: #1e293b; border-left: 4px solid #06b6d4; padding: 16px; border-radius: 6px; margin: 20px 0; }}
        .detail-row {{ display: flex; margin-bottom: 8px; font-size: 14px; }}
        .detail-label {{ color: #9ca3af; width: 140px; font-weight: 500; }}
        .detail-val {{ color: #f3f4f6; font-weight: 600; }}
        .btn {{ display: inline-block; background: #06b6d4; color: #000; font-weight: 700; padding: 12px 24px; border-radius: 8px; text-decoration: none; margin-top: 15px; }}
        .mgmt-links {{ margin-top: 25px; padding-top: 20px; border-top: 1px solid #374151; font-size: 13px; color: #9ca3af; }}
        .mgmt-links a {{ color: #38bdf8; text-decoration: none; margin-right: 15px; }}
        .footer {{ background: #0b0f19; padding: 20px 30px; font-size: 12px; color: #6b7280; text-align: center; border-top: 1px solid #1f2937; }}
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <div class="logo">TREVASQ QUANTUM SOLUTIONS</div>
          <div class="badge">QGuard Platform Demo</div>
        </div>
        <div class="content">
          <h2 class="title">{'Your Demo Has Been Rescheduled' if is_reschedule else 'Your Demo is Confirmed!'}</h2>
          <p style="color: #d1d5db;">Hi {booking.name},</p>
          <p style="color: #d1d5db;">
            We're excited to demonstrate how <strong>QGuard</strong> protects enterprise infrastructure against post-quantum cyber threats using NIST-standardized lattice cryptography.
          </p>
          
          <div class="highlight-box">
            <div class="detail-row"><span class="detail-label">Reference ID:</span><span class="detail-val">{booking.booking_reference}</span></div>
            <div class="detail-row"><span class="detail-label">Date & Time:</span><span class="detail-val" style="color: #38bdf8;">{formatted_time_local}</span></div>
            <div class="detail-row"><span class="detail-label">UTC Time:</span><span class="detail-val">{formatted_time_utc}</span></div>
            <div class="detail-row"><span class="detail-label">Duration:</span><span class="detail-val">{settings.SLOT_DURATION_MINUTES} Minutes</span></div>
            <div class="detail-row"><span class="detail-label">Company:</span><span class="detail-val">{booking.company} ({booking.job_title})</span></div>
            <div class="detail-row"><span class="detail-label">Meeting Room:</span><span class="detail-val"><a href="{settings.DEMO_MEETING_URL}" style="color: #34d399;">Join Demo Room</a></span></div>
          </div>

          <p style="color: #9ca3af; font-size: 14px;">
            A calendar invitation (<code>.ics</code>) has been attached to this email so you can add this session to Google Calendar, Outlook, or Apple Calendar with one click.
          </p>

          <div class="mgmt-links">
            <strong>Need to make changes?</strong><br>
            <a href="{reschedule_url}">Reschedule Demo Slot</a> |
            <a href="{cancel_url}" style="color: #f87171;">Cancel Demo</a>
          </div>
        </div>
        <div class="footer">
          TrevasQ Quantum Solutions &bull; {settings.ORGANIZER_EMAIL} &bull; Enterprise Quantum Defense
        </div>
      </div>
    </body>
    </html>
    """

    # Plain text alternative
    text_content = (
        f"Hi {booking.name},\n\n"
        f"{'Your demo has been rescheduled.' if is_reschedule else 'Your demo is confirmed!'}\n\n"
        f"Booking Reference: {booking.booking_reference}\n"
        f"Scheduled Time: {formatted_time_local} ({formatted_time_utc})\n"
        f"Duration: {settings.SLOT_DURATION_MINUTES} minutes\n"
        f"Meeting Link: {settings.DEMO_MEETING_URL}\n\n"
        f"Manage your booking:\n"
        f"Reschedule: {reschedule_url}\n"
        f"Cancel: {cancel_url}\n\n"
        f"TrevasQ Quantum Solutions"
    )

    ics_bytes = generate_ics_calendar(booking, is_cancellation=False)

    # If SMTP is not configured, trigger development fallback logger
    if not is_smtp_configured():
        logger.info(
            "==================== [EMAIL SERVICE: DEV FALLBACK LOG] ====================\n"
            f"TO: {booking.email}\n"
            f"SUBJECT: {subject}\n"
            f"BOOKING REF: {booking.booking_reference}\n"
            f"TIME: {formatted_time_local} ({formatted_time_utc})\n"
            f"RESCHEDULE LINK: {reschedule_url}\n"
            f"CANCEL LINK: {cancel_url}\n"
            f"ICS ATTACHMENT GENERATED: {len(ics_bytes)} bytes\n"
            "============================================================================"
        )
        return True

    # Real SMTP Dispatch
    try:
        msg = MIMEMultipart("mixed")
        msg["Subject"] = subject
        msg["From"] = f"{settings.ORGANIZER_NAME} <{settings.SMTP_FROM_EMAIL}>"
        msg["To"] = booking.email

        msg_body = MIMEMultipart("alternative")
        msg_body.attach(MIMEText(text_content, "plain"))
        msg_body.attach(MIMEText(html_content, "html"))
        msg.attach(msg_body)

        # Attach .ics calendar invite
        ics_part = MIMEBase("text", "calendar", method="REQUEST", name="qguard-demo.ics")
        ics_part.set_payload(ics_bytes)
        encoders.encode_base64(ics_part)
        ics_part.add_header("Content-Disposition", 'attachment; filename="qguard-demo.ics"')
        ics_part.add_header("Content-Class", "urn:content-classes:calendarmessage")
        msg.attach(ics_part)

        if settings.SMTP_USE_SSL:
            with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.sendmail(settings.SMTP_FROM_EMAIL, [booking.email], msg.as_string())
        else:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                if settings.SMTP_USE_TLS:
                    server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.sendmail(settings.SMTP_FROM_EMAIL, [booking.email], msg.as_string())

        logger.info(f"Booking confirmation email sent successfully to {booking.email}")
        return True
    except Exception as exc:
        logger.error(f"Failed to send email to {booking.email}: {exc}", exc_info=True)
        return False


def send_cancellation_email(booking: Booking) -> bool:
    """Send cancellation confirmation email with updated calendar cancellation .ics."""
    formatted_time_local = _format_datetime_for_user(booking.start_time_utc, booking.timezone)
    subject = f"Cancelled: QGuard Demo Booking (Ref: {booking.booking_reference})"

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: sans-serif; background-color: #0b0f19; color: #f3f4f6; padding: 20px;">
      <div style="max-width: 600px; margin: 0 auto; background: #111827; border: 1px solid #374151; border-radius: 10px; padding: 25px;">
        <h2 style="color: #f87171; margin-top: 0;">Demo Booking Cancelled</h2>
        <p>Hi {booking.name},</p>
        <p>Your demo booking <strong>{booking.booking_reference}</strong> scheduled for <strong>{formatted_time_local}</strong> has been cancelled and the slot has been released.</p>
        <p>If you would like to book a demo at another time in the future, please feel free to visit our website.</p>
        <p style="margin-top: 20px; color: #9ca3af; font-size: 13px;">TrevasQ Quantum Solutions &bull; demos@trevasq.com</p>
      </div>
    </body>
    </html>
    """

    ics_bytes = generate_ics_calendar(booking, is_cancellation=True)

    if not is_smtp_configured():
        logger.info(
            "==================== [EMAIL SERVICE: CANCELLATION FALLBACK LOG] ====================\n"
            f"TO: {booking.email}\n"
            f"SUBJECT: {subject}\n"
            f"REF: {booking.booking_reference}\n"
            f"CANCELLED TIME: {formatted_time_local}\n"
            "===================================================================================="
        )
        return True

    try:
        msg = MIMEMultipart("mixed")
        msg["Subject"] = subject
        msg["From"] = f"{settings.ORGANIZER_NAME} <{settings.SMTP_FROM_EMAIL}>"
        msg["To"] = booking.email

        msg_body = MIMEMultipart("alternative")
        msg_body.attach(MIMEText(f"Your booking {booking.booking_reference} for {formatted_time_local} has been cancelled.", "plain"))
        msg_body.attach(MIMEText(html_content, "html"))
        msg.attach(msg_body)

        ics_part = MIMEBase("text", "calendar", method="CANCEL", name="qguard-demo-cancellation.ics")
        ics_part.set_payload(ics_bytes)
        encoders.encode_base64(ics_part)
        ics_part.add_header("Content-Disposition", 'attachment; filename="qguard-demo-cancelled.ics"')
        msg.attach(ics_part)

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, [booking.email], msg.as_string())
        return True
    except Exception as exc:
        logger.error(f"Failed to send cancellation email to {booking.email}: {exc}")
        return False
