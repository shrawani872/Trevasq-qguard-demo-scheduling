import React from 'react';
import { ShieldCheck, Calendar, Zap, Lock } from 'lucide-react';

export default function SecurityBanner({ onOpenBooking }) {
  return (
    <section id="proof" className="py-16 bg-gradient-to-b from-[#080c14] to-[#0d1527] border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="relative rounded-3xl p-8 sm:p-12 overflow-hidden bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-950/40 border border-cyan-500/30 shadow-2xl">
          
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Zero Risk Demonstration &bull; Non-Production Safe</span>
              </div>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white">
                Ready to Transition Your Stack to Post-Quantum Resilience?
              </h2>

              <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
                Join our Cryptography Solutions Architects for an interactive 30-minute demonstration of QGuard. We will evaluate your current cryptographic algorithms, benchmark hybrid key exchanges, and simulate quantum attack vectors on live telemetry.
              </p>

              <div className="flex flex-wrap gap-6 pt-2 text-xs font-mono text-slate-400">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-cyan-400" />
                  <span>30-Minute Interactive Walkthrough</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-teal-400" />
                  <span>Instant Calendar Sync (.ics)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-400" />
                  <span>No Account / Registration Required</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col items-stretch lg:items-end justify-center">
              <button
                onClick={onOpenBooking}
                className="w-full sm:w-auto px-8 py-4 rounded-xl text-base font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-300 hover:from-cyan-300 hover:to-emerald-200 shadow-xl shadow-cyan-500/20 active:scale-95 transition-all text-center"
              >
                Schedule Your Demo Now
              </button>
              <span className="text-[11px] text-slate-400 text-center lg:text-right mt-3">
                Mon - Fri &bull; 10:00 AM - 5:00 PM EST
              </span>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
}
