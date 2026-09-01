const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

/**
 * Helper to handle fetch responses and extract meaningful error details.
 */
async function handleResponse(response) {
  if (!response.ok) {
    let errorDetail = 'An unexpected error occurred. Please try again.';
    try {
      const errorJson = await response.json();
      if (errorJson.detail) {
        errorDetail = typeof errorJson.detail === 'string' ? errorJson.detail : JSON.stringify(errorJson.detail);
      } else if (errorJson.errors && Array.isArray(errorJson.errors)) {
        errorDetail = errorJson.errors.join(' | ');
      }
    } catch {
      errorDetail = `Request failed with status ${response.status} (${response.statusText})`;
    }
    const error = new Error(errorDetail);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/**
 * Query available 30-minute business slots for a given date and timezone.
 */
export async function fetchAvailability(dateStr, timezone) {
  const url = `${API_BASE_URL}/availability?date=${encodeURIComponent(dateStr)}&timezone=${encodeURIComponent(timezone)}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/json'
    }
  });
  return handleResponse(response);
}

/**
 * Submit a new demo booking.
 */
export async function createBooking(bookingPayload) {
  const url = `${API_BASE_URL}/bookings`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify(bookingPayload)
  });
  return handleResponse(response);
}

/**
 * Lookup booking details by secure reschedule or cancellation token.
 */
export async function fetchBookingByToken(token) {
  const url = `${API_BASE_URL}/bookings/${encodeURIComponent(token)}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/json'
    }
  });
  return handleResponse(response);
}

/**
 * Reschedule an existing booking to a new time slot.
 */
export async function rescheduleBooking(token, newStartTimeUtc, timezone) {
  const url = `${API_BASE_URL}/bookings/${encodeURIComponent(token)}/reschedule`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      new_start_time_utc: newStartTimeUtc,
      timezone: timezone
    })
  });
  return handleResponse(response);
}

/**
 * Cancel an existing booking.
 */
export async function cancelBooking(token) {
  const url = `${API_BASE_URL}/bookings/${encodeURIComponent(token)}/cancel`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Accept': 'application/json'
    }
  });
  return handleResponse(response);
}

/**
 * Batch lookup bookings by tokens for My Bookings dashboard.
 */
export async function batchLookupBookings(tokens) {
  const url = `${API_BASE_URL}/bookings/batch-lookup`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({ tokens })
  });
  return handleResponse(response);
}

/**
 * Return direct URL for ICS calendar invitation download.
 */
export function getIcsDownloadUrl(bookingReference) {
  return `${API_BASE_URL}/bookings/${encodeURIComponent(bookingReference)}/ics`;
}
