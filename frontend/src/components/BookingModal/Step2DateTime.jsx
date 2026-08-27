import React, { useState, useEffect } from 'react';
import { Globe, Calendar as CalendarIcon, Clock, ChevronLeft, ChevronRight, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { fetchAvailability } from '../../services/api';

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

export default function Step2DateTime({ formData, updateFormData, onNext, onBack, onError }) {
  // Generate list of next 14 upcoming business days (Mon-Fri)
  const getUpcomingWeekdays = () => {
    const dates = [];
    let cur = new Date();
    // Start from tomorrow or next business day
    cur.setDate(cur.getDate() + 1);

    while (dates.length < 10) {
      const day = cur.getDay();
      if (day !== 0 && day !== 6) {
        // Weekday
        const yyyy = cur.getFullYear();
        const mm = String(cur.getMonth() + 1).padStart(2, '0');
        const dd = String(cur.getDate()).padStart(2, '0');
        const isoDate = `${yyyy}-${mm}-${dd}`;
        const weekdayShort = cur.toLocaleDateString('en-US', { weekday: 'short' });
        const monthShort = cur.toLocaleDateString('en-US', { month: 'short' });
        const dayNum = cur.getDate();

        dates.push({
          isoDate,
          weekdayShort,
          monthShort,
          dayNum,
          formatted: `${weekdayShort}, ${monthShort} ${dayNum}`
        });
      }
      cur.setDate(cur.getDate() + 1);
    }
    return dates;
  };

  const availableDates = React.useMemo(() => getUpcomingWeekdays(), []);

  // Timezone state (default auto-detected)
  const detectedTimezone = React.useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";
    } catch {
      return "America/New_York";
    }
  }, []);

  const [selectedTimezone, setSelectedTimezone] = useState(formData.timezone || detectedTimezone);
  const [selectedDate, setSelectedDate] = useState(formData.selectedDate || availableDates[0]?.isoDate);
  const [selectedSlot, setSelectedSlot] = useState(formData.selectedSlot || null);

  const [loadingSlots, setLoadingSlots] = useState(false);
  const [availabilityData, setAvailabilityData] = useState(null);
  const [slotError, setSlotError] = useState(null);

  // Fetch slots whenever date or timezone changes
  useEffect(() => {
    if (!selectedDate || !selectedTimezone) return;

    let isMounted = true;
    setLoadingSlots(true);
    setSlotError(null);

    fetchAvailability(selectedDate, selectedTimezone)
      .then((data) => {
        if (isMounted) {
          setAvailabilityData(data);
          // If previous selectedSlot is not available in new data, clear it
          if (selectedSlot) {
            const match = data.slots.find(
              (s) => s.start_time_utc === selectedSlot.start_time_utc && s.is_available
            );
            if (!match) {
              setSelectedSlot(null);
            }
          }
        }
      })
      .catch((err) => {
        if (isMounted) {
          setSlotError(err.message || "Failed to load slots for this date.");
          if (onError) onError(err.message);
        }
      })
      .finally(() => {
        if (isMounted) setLoadingSlots(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedDate, selectedTimezone]);

  const handleTimezoneChange = (tz) => {
    setSelectedTimezone(tz);
    updateFormData({ timezone: tz });
  };

  const handleSelectSlot = (slot) => {
    if (!slot.is_available) return;
    setSelectedSlot(slot);
    updateFormData({
      selectedDate,
      selectedSlot: slot,
      start_time_utc: slot.start_time_utc,
      timezone: selectedTimezone
    });
  };

  const handleProceed = () => {
    if (!selectedSlot) {
      setSlotError("Please choose an available 30-minute demo slot to continue.");
      return;
    }
    updateFormData({
      selectedDate,
      selectedSlot,
      start_time_utc: selectedSlot.start_time_utc,
      timezone: selectedTimezone
    });
    onNext();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="text-xl font-bold text-white">Select Date & Time</h3>
          <p className="text-xs text-slate-400">
            30-minute interactive product demo & architectural review.
          </p>
        </div>

        {/* Timezone Selector */}
        <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 rounded-xl px-3 py-1.5 self-start sm:self-auto">
          <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-mono text-slate-400 font-semibold">Your Timezone</span>
            <select
              value={selectedTimezone}
              onChange={(e) => handleTimezoneChange(e.target.value)}
              className="bg-transparent text-xs text-cyan-300 font-medium focus:outline-none cursor-pointer pr-2"
            >
              {/* Ensure current detected timezone is in the list if not common */}
              {!COMMON_TIMEZONES.some(tz => tz.value === selectedTimezone) && (
                <option value={selectedTimezone} className="bg-slate-900 text-white">
                  {selectedTimezone} (Auto-detected)
                </option>
              )}
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value} className="bg-slate-900 text-white">
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Date Carousel / Pill Picker */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <CalendarIcon className="w-3.5 h-3.5 text-cyan-400" />
          <span>Available Dates</span>
        </label>
        <div className="flex gap-2 overflow-x-auto pb-2 pt-1 scrollbar-thin">
          {availableDates.map((dateObj) => {
            const isSelected = selectedDate === dateObj.isoDate;
            return (
              <button
                key={dateObj.isoDate}
                type="button"
                onClick={() => setSelectedDate(dateObj.isoDate)}
                className={`flex flex-col items-center justify-center min-w-[76px] py-2.5 px-3 rounded-xl border transition-all duration-150 shrink-0 ${
                  isSelected
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/10 font-bold scale-[1.02]'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <span className="text-[11px] font-medium uppercase">{dateObj.weekdayShort}</span>
                <span className="text-lg font-extrabold text-white mt-0.5">{dateObj.dayNum}</span>
                <span className="text-[10px] text-slate-400">{dateObj.monthShort}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 30-Minute Demo Slots Grid */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>Available Slots ({selectedTimezone})</span>
          </label>
          <span className="text-[11px] text-slate-400 font-mono">
            30 min session
          </span>
        </div>

        {loadingSlots ? (
          <div className="h-44 flex flex-col items-center justify-center bg-slate-900/50 rounded-xl border border-slate-800">
            <Loader2 className="w-6 h-6 text-cyan-400 animate-spin mb-2" />
            <span className="text-xs text-slate-400">Loading real-time availability...</span>
          </div>
        ) : slotError ? (
          <div className="p-4 bg-rose-950/40 border border-rose-500/40 rounded-xl text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{slotError}</span>
          </div>
        ) : availabilityData?.slots?.length === 0 ? (
          <div className="h-36 flex flex-col items-center justify-center bg-slate-900/40 rounded-xl border border-slate-800 text-slate-400 text-xs">
            <span>No demo slots available for this date.</span>
            <span className="text-[11px] text-slate-500 mt-1">Please select another weekday above.</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
            {availabilityData?.slots.map((slot) => {
              const isSelected = selectedSlot?.start_time_utc === slot.start_time_utc;
              const isAvail = slot.is_available;

              return (
                <button
                  key={slot.start_time_utc}
                  type="button"
                  disabled={!isAvail}
                  onClick={() => handleSelectSlot(slot)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-medium border flex items-center justify-between transition-all duration-150 ${
                    isSelected
                      ? 'bg-gradient-to-r from-cyan-500 to-teal-500 border-cyan-400 text-slate-950 font-bold shadow-md shadow-cyan-500/20'
                      : isAvail
                      ? 'bg-slate-900/90 hover:bg-slate-800/90 border-slate-700/80 text-white hover:border-cyan-500/40'
                      : 'bg-slate-950/40 border-slate-800/60 text-slate-600 cursor-not-allowed line-through'
                  }`}
                >
                  <span>{slot.start_time_local}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                    isSelected
                      ? 'bg-slate-950/20 text-slate-950 font-bold'
                      : isAvail
                      ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/20'
                      : 'bg-slate-900 text-slate-600'
                  }`}>
                    {isSelected ? 'SELECTED' : isAvail ? 'OPEN' : slot.status}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Slot Notice */}
      {selectedSlot && (
        <div className="p-3 bg-cyan-950/40 border border-cyan-500/30 rounded-xl flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-cyan-300">
            <Clock className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>
              <strong>Selected:</strong> {selectedSlot.formatted_date} at {selectedSlot.start_time_local} – {selectedSlot.end_time_local} ({selectedTimezone})
            </span>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <div className="pt-2 flex items-center justify-between border-t border-slate-800">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          disabled={!selectedSlot}
          onClick={handleProceed}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs text-slate-950 transition-all ${
            selectedSlot
              ? 'bg-gradient-to-r from-cyan-400 to-teal-300 hover:from-cyan-300 hover:to-teal-200 shadow-lg shadow-cyan-500/20 active:scale-95'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span>Review Booking</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
