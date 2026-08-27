import React, { useState } from 'react';
import { ChevronLeft, Check, User, Mail, Building, Briefcase, Phone, Clock, Globe, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import { createBooking } from '../../services/api';

export default function Step3Review({ formData, onBack, onBookingSuccess, onError }) {
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const handleConfirmBooking = async () => {
    setSubmitting(true);
    setSubmitError(null);

    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        company: formData.company.trim(),
        job_title: formData.job_title.trim(),
        phone: formData.phone ? formData.phone.trim() : null,
        start_time_utc: formData.start_time_utc,
        timezone: formData.timezone
      };

      const result = await createBooking(payload);
      onBookingSuccess(result);
    } catch (err) {
      const errorMsg = err.message || "Failed to confirm demo booking.";
      setSubmitError(errorMsg);
      if (onError) onError(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h3 className="text-xl font-bold text-white">Review & Confirm Your Demo</h3>
        <p className="text-xs text-slate-400 mt-1">
          Please verify your details and scheduled time before confirming.
        </p>
      </div>

      {/* Error Alert */}
      {submitError && (
        <div className="p-4 bg-rose-950/60 border border-rose-500/50 rounded-xl text-rose-200 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <strong className="font-semibold block mb-0.5">Booking Could Not Be Completed</strong>
            <span>{submitError}</span>
            {submitError.includes("already been booked") && (
              <p className="mt-2 text-cyan-300 underline cursor-pointer" onClick={onBack}>
                &larr; Click here to return and pick another available slot.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Review Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Attendee Details Card */}
        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-800">
            <User className="w-3.5 h-3.5 text-cyan-400" />
            <span>Attendee Details</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Name:</span>
              <span className="text-white font-medium">{formData.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Work Email:</span>
              <span className="text-white font-mono">{formData.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Company:</span>
              <span className="text-white font-medium">{formData.company}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Job Title:</span>
              <span className="text-white font-medium">{formData.job_title}</span>
            </div>
            {formData.phone && (
              <div className="flex justify-between">
                <span className="text-slate-400">Phone:</span>
                <span className="text-white font-mono">{formData.phone}</span>
              </div>
            )}
          </div>
        </div>

        {/* Demo Time & Format Card */}
        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-teal-300 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-800">
            <Clock className="w-3.5 h-3.5 text-teal-400" />
            <span>Scheduled Demo Slot</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Date:</span>
              <span className="text-white font-semibold">{formData.selectedSlot?.formatted_date}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Local Time:</span>
              <span className="text-cyan-300 font-bold">
                {formData.selectedSlot?.start_time_local} – {formData.selectedSlot?.end_time_local}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Timezone:</span>
              <span className="text-white">{formData.timezone}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Duration:</span>
              <span className="text-emerald-400 font-semibold">30 Minutes</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Format:</span>
              <span className="text-slate-300">Live 1-on-1 Virtual Session</span>
            </div>
          </div>
        </div>

      </div>

      {/* Assurance / Privacy note */}
      <div className="p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-500/20 text-xs text-slate-300 flex items-center gap-3">
        <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0" />
        <span>
          A calendar invitation (<code>.ics</code>) will be generated and emailed to <strong>{formData.email}</strong> alongside secure management links.
        </span>
      </div>

      {/* Bottom Actions */}
      <div className="pt-2 flex items-center justify-between border-t border-slate-800">
        <button
          type="button"
          disabled={submitting}
          onClick={onBack}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Edit Slot / Info</span>
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={handleConfirmBooking}
          className="flex items-center gap-2 px-8 py-3 rounded-xl font-bold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-300 hover:from-cyan-300 hover:to-emerald-200 shadow-xl shadow-cyan-500/25 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Securing Slot...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>Confirm & Book Demo</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
