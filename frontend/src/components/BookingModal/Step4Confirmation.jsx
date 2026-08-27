import React, { useState } from 'react';
import { CheckCircle2, Download, Copy, Check, ExternalLink, Calendar, Key, AlertTriangle, ArrowRight } from 'lucide-react';
import { getIcsDownloadUrl } from '../../services/api';

export default function Step4Confirmation({ bookingResult, onClose, onReset }) {
  const [copiedToken, setCopiedToken] = useState(null);

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    setCopiedToken(label);
    setTimeout(() => setCopiedToken(null), 2500);
  };

  const icsUrl = getIcsDownloadUrl(bookingResult.booking_reference);

  return (
    <div className="space-y-6 text-center sm:text-left">
      {/* Top Success Badge */}
      <div className="flex flex-col sm:flex-row items-center gap-4 bg-gradient-to-r from-emerald-950/60 to-cyan-950/40 p-5 rounded-2xl border border-emerald-500/30">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0 shadow-lg shadow-emerald-500/10">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <div>
          <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-900/60 text-emerald-300 border border-emerald-500/30 uppercase">
            Demo Confirmed
          </span>
          <h3 className="text-xl font-bold text-white mt-1">We've Secured Your Time Slot!</h3>
          <p className="text-xs text-slate-300 mt-0.5">
            A calendar invitation and confirmation email have been sent to <strong className="text-white">{bookingResult.email}</strong>.
          </p>
        </div>
      </div>

      {/* Booking Summary Box */}
      <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <span className="text-xs text-slate-400 font-medium">Booking Reference</span>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="font-mono text-base font-bold text-cyan-300">{bookingResult.booking_reference}</span>
            <button
              type="button"
              onClick={() => copyToClipboard(bookingResult.booking_reference, 'ref')}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              title="Copy Reference"
            >
              {copiedToken === 'ref' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
          <div>
            <span className="text-slate-500 text-[10px] uppercase font-semibold">Attendee</span>
            <div className="text-white font-medium mt-0.5">{bookingResult.name}</div>
            <div className="text-slate-400 text-[11px]">{bookingResult.company} &bull; {bookingResult.job_title}</div>
          </div>

          <div>
            <span className="text-slate-500 text-[10px] uppercase font-semibold">Scheduled Time</span>
            <div className="text-cyan-300 font-bold mt-0.5">
              {bookingResult.start_time_local} – {bookingResult.end_time_local}
            </div>
            <div className="text-slate-400 text-[11px]">{bookingResult.timezone} (30 mins)</div>
          </div>
        </div>
      </div>

      {/* 1-Click .ICS Download Action */}
      <div className="p-4 rounded-xl bg-slate-900/60 border border-cyan-500/20 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-left">
          <Calendar className="w-5 h-5 text-cyan-400 shrink-0" />
          <div>
            <span className="font-bold text-white block">Add to your calendar</span>
            <span className="text-slate-400 text-[11px]">Download universal <code>.ics</code> for Google Calendar, Apple, Outlook</span>
          </div>
        </div>
        <a
          href={icsUrl}
          download={`qguard-demo-${bookingResult.booking_reference}.ics`}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors shadow-md shadow-cyan-500/20 shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download .ICS</span>
        </a>
      </div>

      {/* Cryptographically Secure Management Links */}
      <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-left space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 uppercase tracking-wider">
          <Key className="w-3.5 h-3.5 text-amber-400" />
          <span>Secure Management Tokens</span>
        </div>
        <p className="text-[11px] text-slate-400">
          Save these private links to modify your demo without creating an account:
        </p>

        {/* Reschedule Link */}
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
          <div className="truncate text-slate-300 text-[11px]">
            <span className="text-cyan-400 font-semibold mr-1">Reschedule:</span>
            <span className="font-mono text-slate-400">{bookingResult.reschedule_url}</span>
          </div>
          <button
            type="button"
            onClick={() => copyToClipboard(bookingResult.reschedule_url, 'reschedule')}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold shrink-0"
          >
            {copiedToken === 'reschedule' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedToken === 'reschedule' ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {/* Cancel Link */}
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
          <div className="truncate text-slate-300 text-[11px]">
            <span className="text-rose-400 font-semibold mr-1">Cancel:</span>
            <span className="font-mono text-slate-400">{bookingResult.cancel_url}</span>
          </div>
          <button
            type="button"
            onClick={() => copyToClipboard(bookingResult.cancel_url, 'cancel')}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold shrink-0"
          >
            {copiedToken === 'cancel' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedToken === 'cancel' ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Done Button */}
      <div className="pt-2 flex justify-end gap-3">
        <button
          type="button"
          onClick={onReset}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-900 border border-slate-800 transition-colors"
        >
          Book Another Demo
        </button>

        <button
          type="button"
          onClick={onClose}
          className="px-6 py-2.5 rounded-xl font-bold text-xs text-slate-950 bg-gradient-to-r from-cyan-400 to-teal-300 hover:from-cyan-300 hover:to-teal-200 transition-all"
        >
          Done
        </button>
      </div>
    </div>
  );
}
