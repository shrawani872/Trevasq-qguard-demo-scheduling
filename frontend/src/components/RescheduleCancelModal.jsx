import React, { useState, useEffect } from 'react';
import { X, Key, Calendar, Clock, AlertCircle, CheckCircle2, User, Building, Trash2, ArrowRight, Loader2, Globe } from 'lucide-react';
import { fetchBookingByToken, rescheduleBooking, cancelBooking, fetchAvailability } from '../services/api';

const COMMON_TIMEZONES = [
  { value: "America/New_York", label: "Eastern Time (US & Canada - ET)" },
  { value: "America/Chicago", label: "Central Time (US & Canada - CT)" },
  { value: "America/Denver", label: "Mountain Time (US & Canada - MT)" },
  { value: "America/Los_Angeles", label: "Pacific Time (US & Canada - PT)" },
  { value: "UTC", label: "Coordinated Universal Time (UTC)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Paris", label: "Paris / Berlin / Amsterdam (CET)" },
  { value: "Asia/Dubai", label: "Dubai (GST - UTC+4)" },
  { value: "Asia/Kolkata", label: "India Standard Time (IST - UTC+5:30)" },
  { value: "Asia/Singapore", label: "Singapore / Hong Kong (SGT - UTC+8)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST - UTC+9)" },
  { value: "Australia/Sydney", label: "Sydney / Melbourne (AEST - UTC+10)" },
];

export default function RescheduleCancelModal({ isOpen, initialToken = '', onClose, onToast }) {
  if (!isOpen) return null;

  const [tokenInput, setTokenInput] = useState(initialToken);
  const [activeToken, setActiveToken] = useState(initialToken);
  const [loading, setLoading] = useState(false);
  const [booking, setBooking] = useState(null);
  const [lookupError, setLookupError] = useState(null);

  const [mode, setMode] = useState('view'); // 'view', 'reschedule', 'cancel_confirm'
  
  // Reschedule state
  const [rescheduleTz, setRescheduleTz] = useState('America/New_York');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState(null);

  // Generate next 10 business days
  const upcomingWeekdays = React.useMemo(() => {
    const dates = [];
    let cur = new Date();
    cur.setDate(cur.getDate() + 1);
    while (dates.length < 8) {
      if (cur.getDay() !== 0 && cur.getDay() !== 6) {
        const yyyy = cur.getFullYear();
        const mm = String(cur.getMonth() + 1).padStart(2, '0');
        const dd = String(cur.getDate()).padStart(2, '0');
        dates.push({
          isoDate: `${yyyy}-${mm}-${dd}`,
          formatted: cur.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
        });
      }
      cur.setDate(cur.getDate() + 1);
    }
    return dates;
  }, []);

  const loadBooking = async (tokenToFetch) => {
    if (!tokenToFetch || !tokenToFetch.trim()) {
      setLookupError("Please enter your secure management token.");
      return;
    }
    setLoading(true);
    setLookupError(null);
    setActionError(null);

    try {
      const data = await fetchBookingByToken(tokenToFetch.trim());
      setBooking(data);
      setActiveToken(tokenToFetch.trim());
      setRescheduleTz(data.timezone || 'America/New_York');
      setRescheduleDate(upcomingWeekdays[0]?.isoDate || '');
      setMode('view');
    } catch (err) {
      setBooking(null);
      setLookupError(err.message || "Invalid or expired token.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialToken) {
      setTokenInput(initialToken);
      loadBooking(initialToken);
    }
  }, [initialToken]);

  // Load available slots when reschedule date/tz changes
  useEffect(() => {
    if (mode !== 'reschedule' || !rescheduleDate || !rescheduleTz) return;

    let isMounted = true;
    setLoadingSlots(true);
    fetchAvailability(rescheduleDate, rescheduleTz)
      .then((data) => {
        if (isMounted) {
          setRescheduleSlots(data.slots || []);
          setSelectedSlot(null);
        }
      })
      .catch((err) => {
        if (isMounted) setActionError(err.message);
      })
      .finally(() => {
        if (isMounted) setLoadingSlots(false);
      });

    return () => {
      isMounted = false;
    };
  }, [mode, rescheduleDate, rescheduleTz]);

  const handleExecuteReschedule = async () => {
    if (!selectedSlot) {
      setActionError("Please select a new time slot to reschedule.");
      return;
    }

    setActionLoading(true);
    setActionError(null);

    try {
      await rescheduleBooking(activeToken, selectedSlot.start_time_utc, rescheduleTz);
      if (onToast) onToast("Booking rescheduled successfully! New confirmation dispatched.", "success");
      await loadBooking(activeToken);
    } catch (err) {
      setActionError(err.message || "Failed to reschedule booking.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleExecuteCancellation = async () => {
    setActionLoading(true);
    setActionError(null);

    try {
      await cancelBooking(activeToken);
      if (onToast) onToast("Booking cancelled successfully. Slot has been released.", "success");
      await loadBooking(activeToken);
    } catch (err) {
      setActionError(err.message || "Failed to cancel booking.");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
    >
      <div className="relative w-full max-w-2xl bg-[#0e1626] border border-cyan-500/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 font-mono">
              Manage Demo Booking
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          
          {/* Token input when no active booking loaded */}
          {(!booking || !initialToken) && (
            <div className="space-y-3 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Enter Your Secure Management Token
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Paste your 32-character token from email or confirmation"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 font-mono"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => loadBooking(tokenInput)}
                  className="px-4 py-2 rounded-xl font-bold text-xs text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-all flex items-center gap-1.5"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Lookup</span>}
                </button>
              </div>
              {lookupError && (
                <div className="text-xs text-rose-400 flex items-center gap-1.5 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{lookupError}</span>
                </div>
              )}
            </div>
          )}

          {/* Booking View */}
          {booking && (
            <div className="space-y-6">
              
              {/* Status Header */}
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-bold text-cyan-300">{booking.booking_reference}</span>
                    <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                      booking.status === 'CONFIRMED'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-950 text-rose-300 border border-rose-500/30'
                    }`}>
                      {booking.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {booking.name} &bull; {booking.company} ({booking.job_title})
                  </div>
                </div>

                <div className="text-left sm:text-right text-xs">
                  <div className="text-slate-400">Scheduled For:</div>
                  <div className="text-white font-bold">{booking.start_time_local} – {booking.end_time_local}</div>
                  <div className="text-slate-500 text-[11px]">{booking.timezone}</div>
                </div>
              </div>

              {/* Action Error */}
              {actionError && (
                <div className="p-3 bg-rose-950/60 border border-rose-500/40 rounded-xl text-rose-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* View Mode Actions */}
              {mode === 'view' && (
                <div className="space-y-4">
                  {booking.status === 'CONFIRMED' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setMode('reschedule')}
                        className="p-4 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/30 hover:border-cyan-400 transition-all text-left flex items-start gap-3 group"
                      >
                        <Calendar className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                        <div>
                          <div className="text-sm font-bold text-white group-hover:text-cyan-300">Reschedule Demo</div>
                          <div className="text-xs text-slate-400 mt-0.5">Select a new 30-min slot. Releases current slot.</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMode('cancel_confirm')}
                        className="p-4 rounded-xl bg-slate-900/90 hover:bg-rose-950/30 border border-slate-800 hover:border-rose-500/40 transition-all text-left flex items-start gap-3 group"
                      >
                        <Trash2 className="w-5 h-5 text-rose-400 shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                        <div>
                          <div className="text-sm font-bold text-white group-hover:text-rose-300">Cancel Demo</div>
                          <div className="text-xs text-slate-400 mt-0.5">Cancel session and release time slot immediately.</div>
                        </div>
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 text-center text-xs text-slate-400">
                      This demo booking has been cancelled and the slot was released.
                    </div>
                  )}
                </div>
              )}

              {/* Reschedule Mode */}
              {mode === 'reschedule' && (
                <div className="space-y-4 pt-2">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <h4 className="text-sm font-bold text-white">Choose New Time Slot</h4>
                    <button
                      type="button"
                      onClick={() => setMode('view')}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Cancel Reschedule
                    </button>
                  </div>

                  {/* Timezone & Date */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Timezone</label>
                      <select
                        value={rescheduleTz}
                        onChange={(e) => setRescheduleTz(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-cyan-300 focus:outline-none"
                      >
                        {COMMON_TIMEZONES.map((tz) => (
                          <option key={tz.value} value={tz.value}>{tz.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">Date</label>
                      <select
                        value={rescheduleDate}
                        onChange={(e) => setRescheduleDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none"
                      >
                        {upcomingWeekdays.map((d) => (
                          <option key={d.isoDate} value={d.isoDate}>{d.formatted}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Slot Grid */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1.5">Available Slots</label>
                    {loadingSlots ? (
                      <div className="h-32 flex items-center justify-center bg-slate-950/60 rounded-xl border border-slate-800">
                        <Loader2 className="w-5 h-5 text-cyan-400 animate-spin mr-2" />
                        <span className="text-xs text-slate-400">Loading slots...</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                        {rescheduleSlots.map((s) => {
                          const isSelected = selectedSlot?.start_time_utc === s.start_time_utc;
                          return (
                            <button
                              key={s.start_time_utc}
                              type="button"
                              disabled={!s.is_available}
                              onClick={() => setSelectedSlot(s)}
                              className={`py-2 px-2.5 rounded-lg text-xs font-medium border transition-all ${
                                isSelected
                                  ? 'bg-cyan-400 text-slate-950 font-bold border-cyan-300'
                                  : s.is_available
                                  ? 'bg-slate-950 hover:bg-slate-900 border-slate-800 text-white'
                                  : 'bg-slate-950/30 border-slate-900 text-slate-600 line-through cursor-not-allowed'
                              }`}
                            >
                              {s.start_time_local}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Confirm Reschedule Button */}
                  <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setMode('view')}
                      className="px-4 py-2 rounded-lg text-xs text-slate-400 hover:text-white"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={!selectedSlot || actionLoading}
                      onClick={handleExecuteReschedule}
                      className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-all disabled:opacity-50"
                    >
                      {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calendar className="w-3.5 h-3.5" />}
                      <span>Save New Slot</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Cancel Confirmation Mode */}
              {mode === 'cancel_confirm' && (
                <div className="p-5 rounded-xl bg-rose-950/30 border border-rose-500/40 space-y-4">
                  <div className="flex items-start gap-3">
                    <Trash2 className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-white">Confirm Demo Cancellation</h4>
                      <p className="text-xs text-slate-300 mt-1">
                        Are you sure you want to cancel this demo? Your 30-minute time slot will be released immediately for other attendees.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => setMode('view')}
                      className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-800"
                    >
                      Keep Booking
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={handleExecuteCancellation}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 transition-all"
                    >
                      {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      <span>Yes, Cancel Booking</span>
                    </button>
                  </div>
                </div>
              )}

            </div>
          )}

        </div>
      </div>
    </div>
  );
}
