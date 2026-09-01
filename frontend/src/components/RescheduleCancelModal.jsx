import React, { useState, useEffect } from 'react';
import {
  X,
  Key,
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle2,
  User,
  Building,
  Trash2,
  ArrowRight,
  Loader2,
  Globe,
  Download,
  RefreshCw,
  Search,
  Check,
  ChevronLeft,
  CalendarDays,
  Shield
} from 'lucide-react';
import {
  fetchBookingByToken,
  rescheduleBooking,
  cancelBooking,
  fetchAvailability,
  batchLookupBookings,
  getIcsDownloadUrl
} from '../services/api';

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

export default function RescheduleCancelModal({ isOpen, initialToken = '', onClose, onToast, onOpenNewBooking }) {
  const [savedBookings, setSavedBookings] = useState([]);
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [activeToken, setActiveToken] = useState(initialToken);
  const [loading, setLoading] = useState(false);
  const [activeBooking, setActiveBooking] = useState(null);
  const [lookupError, setLookupError] = useState(null);

  // 'list' (My Bookings list), 'detail' (single booking view), 'reschedule' (slot picker), 'cancel_confirm'
  const [viewMode, setViewMode] = useState(initialToken ? 'detail' : 'list');

  // Reschedule state
  const [rescheduleTz, setRescheduleTz] = useState('America/New_York');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState(null);

  const getStoredTokenEntries = () => {
    try {
      const raw = localStorage.getItem('qguard_my_bookings');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((entry) => ({
          booking_reference: entry.booking_reference,
          reschedule_token: entry.reschedule_token,
          cancel_token: entry.cancel_token,
        }))
        .filter((entry) => entry.reschedule_token || entry.cancel_token);
    } catch {
      return [];
    }
  };

  const saveStoredTokenEntries = (entries) => {
    try {
      localStorage.setItem('qguard_my_bookings', JSON.stringify(entries));
    } catch (e) {
      console.warn("Error updating localStorage", e);
    }
  };

  const upcomingWeekdays = React.useMemo(() => {
    const dates = [];
    let cur = new Date();
    cur.setDate(cur.getDate() + 1);
    while (dates.length < 10) {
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

  const refreshSavedBookings = async () => {
    const tokenEntries = getStoredTokenEntries();
    if (tokenEntries.length === 0) {
      setSavedBookings([]);
      return;
    }

    const tokens = [
      ...new Set(
        tokenEntries.flatMap((entry) => [entry.reschedule_token, entry.cancel_token].filter(Boolean))
      ),
    ];

    try {
      const liveData = await batchLookupBookings(tokens);
      if (liveData && Array.isArray(liveData)) {
        setSavedBookings(liveData);
        const updatedEntries = liveData.map((booking) => ({
          booking_reference: booking.booking_reference,
          reschedule_token: booking.reschedule_token,
          cancel_token: booking.cancel_token,
        }));
        saveStoredTokenEntries(updatedEntries);
      } else {
        setSavedBookings([]);
      }
    } catch (e) {
      console.warn("Failed to sync saved bookings with server", e);
      setSavedBookings([]);
    }
  };

  const loadSingleBooking = async (tokenToFetch, targetMode = 'detail') => {
    if (!tokenToFetch || !tokenToFetch.trim()) {
      setLookupError("Please enter your secure management token.");
      return;
    }
    setLoading(true);
    setLookupError(null);
    setActionError(null);

    try {
      const data = await fetchBookingByToken(tokenToFetch.trim());
      setActiveBooking(data);
      setActiveToken(tokenToFetch.trim());
      setRescheduleTz(data.timezone || 'America/New_York');
      setRescheduleDate(upcomingWeekdays[0]?.isoDate || '');
      setViewMode(targetMode);

      const tokenEntries = getStoredTokenEntries();
      const tokenEntry = {
        booking_reference: data.booking_reference,
        reschedule_token: data.reschedule_token,
        cancel_token: data.cancel_token,
      };
      const exists = tokenEntries.some((entry) => entry.booking_reference === data.booking_reference);
      if (!exists) {
        saveStoredTokenEntries([tokenEntry, ...tokenEntries]);
      } else {
        saveStoredTokenEntries(
          tokenEntries.map((entry) =>
            entry.booking_reference === data.booking_reference ? tokenEntry : entry
          )
        );
      }
    } catch (err) {
      setActiveBooking(null);
      setLookupError(err.message || "Invalid or expired booking token.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      refreshSavedBookings();
    }
  }, [isOpen]);

  useEffect(() => {
    if (initialToken && isOpen) {
      setTokenInput(initialToken);
      loadSingleBooking(initialToken, 'detail');
    }
  }, [initialToken, isOpen]);

  useEffect(() => {
    if (!isOpen || viewMode !== 'reschedule' || !rescheduleDate || !rescheduleTz) return;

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
  }, [isOpen, viewMode, rescheduleDate, rescheduleTz]);

  if (!isOpen) return null;

  const handleExecuteReschedule = async () => {
    if (!selectedSlot) {
      setActionError("Please select a new time slot to reschedule.");
      return;
    }

    setActionLoading(true);
    setActionError(null);

    const tokenToUse = activeBooking?.reschedule_token;
    if (!tokenToUse) {
      setActionError("Reschedule token not available for this booking.");
      setActionLoading(false);
      return;
    }

    try {
      const updated = await rescheduleBooking(tokenToUse, selectedSlot.start_time_utc, rescheduleTz);
      if (onToast) onToast("Booking rescheduled successfully! Updated confirmation dispatched.", "success");
      await loadSingleBooking(tokenToUse, 'detail');
      await refreshSavedBookings();
    } catch (err) {
      setActionError(err.message || "Failed to reschedule booking.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleExecuteCancellation = async () => {
    setActionLoading(true);
    setActionError(null);

    const tokenToUse = activeBooking?.cancel_token;
    if (!tokenToUse) {
      setActionError("Cancellation token not available for this booking.");
      setActionLoading(false);
      return;
    }

    try {
      await cancelBooking(tokenToUse);
      if (onToast) onToast("Demo booking cancelled and time slot released successfully.", "success");
      await loadSingleBooking(tokenToUse, 'detail');
      await refreshSavedBookings();
    } catch (err) {
      setActionError(err.message || "Failed to cancel booking.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveFromLocalList = (bookingRef) => {
    const tokenEntries = getStoredTokenEntries();
    const filtered = tokenEntries.filter((entry) => entry.booking_reference !== bookingRef);
    saveStoredTokenEntries(filtered);
    setSavedBookings((current) => current.filter((booking) => booking.booking_reference !== bookingRef));
    if (onToast) onToast("Booking removed from your local list.", "info");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
    >
      <div className="relative w-full max-w-2xl bg-[#0e1626] border border-cyan-500/30 rounded-2xl shadow-2xl shadow-cyan-950/60 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 font-mono">
                {viewMode === 'list' ? 'My Demo Bookings' : 'Manage Booking'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {viewMode !== 'list' && (
              <button
                type="button"
                onClick={() => {
                  setViewMode('list');
                  refreshSavedBookings();
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-cyan-300 hover:text-white bg-slate-900 border border-slate-800 hover:border-cyan-500/30 transition-all flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>All Bookings</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">

          {/* Top Token Search / Import Bar (Always accessible) */}
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-cyan-400" />
              <span>Lookup Booking by Token</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Paste your 32-character token from confirmation or email"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadSingleBooking(tokenInput, 'detail')}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-mono"
              />
              <button
                type="button"
                disabled={loading || !tokenInput.trim()}
                onClick={() => loadSingleBooking(tokenInput, 'detail')}
                className="px-4 py-2 rounded-xl font-bold text-xs text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Lookup</span>}
              </button>
            </div>
            {lookupError && (
              <div className="text-xs text-rose-400 flex items-center gap-1.5 mt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{lookupError}</span>
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* MODE 1: MY BOOKINGS LIST VIEW                                             */}
          {/* ========================================================================= */}
          {viewMode === 'list' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">
                  Your Scheduled Demonstrations ({savedBookings.length})
                </h3>
                <button
                  type="button"
                  onClick={refreshSavedBookings}
                  className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Refresh</span>
                </button>
              </div>

              {savedBookings.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-slate-900/40 border border-slate-800 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 mx-auto">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">No Previous Bookings Found</h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      You haven't booked any product demos on this browser yet, or you can paste a token above to import one.
                    </p>
                  </div>
                  {onOpenNewBooking && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenNewBooking();
                        }}
                        className="px-5 py-2.5 rounded-xl font-bold text-xs text-slate-950 bg-gradient-to-r from-cyan-400 to-teal-300 hover:from-cyan-300 transition-all"
                      >
                        Book a 30-Min Demo &rarr;
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {savedBookings.map((b) => {
                    const isConfirmed = b.status === 'CONFIRMED';
                    const isCancelled = b.status === 'CANCELLED';
                    const icsLink = getIcsDownloadUrl(b.booking_reference);

                    return (
                      <div
                        key={b.booking_reference}
                        className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all space-y-3"
                      >
                        {/* Top Reference & Status */}
                        <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-cyan-300">{b.booking_reference}</span>
                            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                              isConfirmed
                                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/30'
                                : 'bg-rose-950/80 text-rose-300 border border-rose-500/30'
                            }`}>
                              {b.status}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {b.company ? `${b.company} (${b.name})` : b.name}
                          </span>
                        </div>

                        {/* Middle Time & Details */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="text-slate-300">
                            {b.formatted_date && <div className="text-white font-medium text-xs mb-0.5">{b.formatted_date}</div>}
                            <div className="flex items-center gap-1.5 text-cyan-300 font-semibold">
                              <Clock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                              <span>{b.start_time_local} – {b.end_time_local || ''}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-slate-400 text-[11px]">
                            <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span>{b.timezone}</span>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
                          <div className="flex items-center gap-2">
                            {/* ICS Download */}
                            <a
                              href={icsLink}
                              download={`qguard-demo-${b.booking_reference}.ics`}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors"
                            >
                              <Download className="w-3.5 h-3.5 text-cyan-400" />
                              <span>.ICS</span>
                            </a>

                            {/* Reschedule button */}
                            {isConfirmed && b.reschedule_token && (
                              <button
                                type="button"
                                onClick={() => loadSingleBooking(b.reschedule_token, 'reschedule')}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-cyan-300 bg-cyan-950/50 hover:bg-cyan-900/60 border border-cyan-500/30 transition-all"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Reschedule</span>
                              </button>
                            )}

                            {/* Cancel button */}
                            {isConfirmed && b.cancel_token && (
                              <button
                                type="button"
                                onClick={() => loadSingleBooking(b.cancel_token, 'cancel_confirm')}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-300 bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/30 transition-all"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Cancel</span>
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => loadSingleBooking(b.reschedule_token || b.cancel_token, 'detail')}
                              className="text-xs text-slate-400 hover:text-white transition-colors"
                            >
                              View Details &rarr;
                            </button>
                            {isCancelled && (
                              <button
                                type="button"
                                onClick={() => handleRemoveFromLocalList(b.booking_reference)}
                                className="text-[11px] text-slate-500 hover:text-slate-300"
                                title="Remove from list"
                              >
                                &times;
                              </button>
                            )}
                          </div>
                        </div>

                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* MODE 2: SINGLE BOOKING DETAIL VIEW                                        */}
          {/* ========================================================================= */}
          {viewMode === 'detail' && activeBooking && (
            <div className="space-y-6">
              
              {/* Status Header */}
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-bold text-cyan-300">{activeBooking.booking_reference}</span>
                    <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                      activeBooking.status === 'CONFIRMED'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-950 text-rose-300 border border-rose-500/30'
                    }`}>
                      {activeBooking.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    {activeBooking.name} &bull; {activeBooking.company} ({activeBooking.job_title})
                  </div>
                </div>

                <div className="text-left sm:text-right text-xs">
                  <div className="text-slate-400">Scheduled For:</div>
                  {activeBooking.formatted_date && <div className="text-white font-semibold">{activeBooking.formatted_date}</div>}
                  <div className="text-cyan-300 font-bold">{activeBooking.start_time_local} – {activeBooking.end_time_local}</div>
                  <div className="text-slate-500 text-[11px]">{activeBooking.timezone}</div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <a
                  href={getIcsDownloadUrl(activeBooking.booking_reference)}
                  download={`qguard-demo-${activeBooking.booking_reference}.ics`}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-all shadow-md shadow-cyan-500/20"
                >
                  <Download className="w-4 h-4" />
                  <span>Download .ICS</span>
                </a>

                {activeBooking.status === 'CONFIRMED' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setViewMode('reschedule')}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-cyan-300 bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 hover:border-cyan-400 transition-all"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reschedule Slot</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setViewMode('cancel_confirm')}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-rose-300 bg-slate-900 hover:bg-rose-950/30 border border-slate-800 hover:border-rose-500/40 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Cancel Booking</span>
                    </button>
                  </>
                )}
              </div>

              {/* Meeting Link & Security Note */}
              <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Meeting Room:</span>
                  <a href={activeBooking.meeting_url} target="_blank" rel="noreferrer" className="text-cyan-400 hover:underline font-mono">
                    {activeBooking.meeting_url}
                  </a>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Attendee Email:</span>
                  <span className="text-white font-mono">{activeBooking.email}</span>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* MODE 3: RESCHEDULE TIME SLOT PICKER                                       */}
          {/* ========================================================================= */}
          {viewMode === 'reschedule' && activeBooking && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <h4 className="text-sm font-bold text-white">Choose New Time Slot</h4>
                <button
                  type="button"
                  onClick={() => setViewMode('detail')}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel Reschedule
                </button>
              </div>

              {actionError && (
                <div className="p-3 bg-rose-950/60 border border-rose-500/40 rounded-xl text-rose-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Timezone & Date Selector */}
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

              {/* Slots Grid */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1.5">Available Slots</label>
                {loadingSlots ? (
                  <div className="h-32 flex items-center justify-center bg-slate-950/60 rounded-xl border border-slate-800">
                    <Loader2 className="w-5 h-5 text-cyan-400 animate-spin mr-2" />
                    <span className="text-xs text-slate-400">Loading available slots...</span>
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
                              ? 'bg-cyan-400 text-slate-950 font-bold border-cyan-300 shadow-sm shadow-cyan-400'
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

              {/* Action Buttons */}
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewMode('detail')}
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
                  {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>Save New Slot</span>
                </button>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* MODE 4: CANCELLATION CONFIRMATION DIALOG                                  */}
          {/* ========================================================================= */}
          {viewMode === 'cancel_confirm' && activeBooking && (
            <div className="p-5 rounded-xl bg-rose-950/30 border border-rose-500/40 space-y-4">
              <div className="flex items-start gap-3">
                <Trash2 className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-white">Confirm Demo Cancellation</h4>
                  <p className="text-xs text-slate-300 mt-1">
                    Are you sure you want to cancel booking <strong>{activeBooking.booking_reference}</strong>? Your 30-minute time slot will be released immediately for other attendees.
                  </p>
                </div>
              </div>

              {actionError && (
                <div className="p-3 bg-rose-950/60 border border-rose-500/40 rounded-xl text-rose-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setViewMode('detail')}
                  className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-800"
                >
                  Keep Booking
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleExecuteCancellation}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 transition-all disabled:opacity-50"
                >
                  {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>Yes, Cancel Booking</span>
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
