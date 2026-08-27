import React from 'react';
import { ShieldCheck, ArrowRight, Lock, Cpu, Sparkles, Terminal, CheckCircle2 } from 'lucide-react';

export default function Hero({ onOpenBooking }) {
  return (
    <section id="overview" className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28">
      {/* Background Decorative Gradients */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-cyan-500/10 blur-[130px] rounded-full pointer-events-none -z-10" />
      <div className="absolute top-1/3 right-10 w-[400px] h-[300px] bg-emerald-500/10 blur-[120px] rounded-full pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Main Copy */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-semibold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>NIST FIPS 203 & 204 Post-Quantum Compliant</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.15]">
              Post-Quantum Cryptography <br />
              <span className="bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent">
                Zero-Trust Defense for Modern Enterprise
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl font-normal leading-relaxed">
              Adversaries are executing <span className="text-cyan-300 font-semibold">"Harvest Now, Decrypt Later"</span> attacks against legacy RSA/ECC encryption today. 
              <strong> QGuard</strong> empowers security teams to deploy quantum-resistant lattice algorithms and hybrid TLS tunnels with zero downtime.
            </p>

            {/* Value bullets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm text-slate-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>NIST ML-KEM & ML-DSA key exchange</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>FIPS-compliant drop-in crypto agility</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Zero latency overhead &lt; 1.2ms</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Real-time quantum threat telemetry</span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-4 flex flex-col sm:flex-row items-center gap-4 justify-center lg:justify-start">
              <button
                onClick={onOpenBooking}
                className="w-full sm:w-auto flex items-center justify-center gap-3 px-8 py-4 rounded-xl text-base font-bold text-slate-950 bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-300 hover:from-cyan-300 hover:to-emerald-200 shadow-xl shadow-cyan-500/25 active:scale-95 transition-all duration-150"
              >
                <span>Schedule a 30-Min Demo</span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <a
                href="#standards"
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-sm font-semibold text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 transition-all duration-150"
              >
                <span>Read Technical Specs</span>
              </a>
            </div>

            {/* Trust Footnote */}
            <p className="text-xs text-slate-500 font-medium">
              ⚡ 30-minute 1-on-1 session with a TrevasQ Cryptographic Engineer &bull; Automated timezone conversion &bull; Calendar .ics included
            </p>
          </div>

          {/* Interactive Quantum Visual Card */}
          <div className="lg:col-span-5">
            <div className="glass-panel-glow rounded-2xl p-6 relative overflow-hidden border border-cyan-500/20">
              
              {/* Header inside terminal */}
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-rose-500/80"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-500/80"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-500/80"></div>
                  <span className="text-xs font-mono text-slate-400 ml-2">trevasq-qguard-v3.4.1</span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                  SHIELD ACTIVE
                </span>
              </div>

              {/* Quantum Live Telemetry Box */}
              <div className="space-y-4 font-mono text-xs">
                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800">
                  <div className="text-slate-400 text-[11px] mb-1">Key Encapsulation Mechanism</div>
                  <div className="text-cyan-300 font-semibold flex items-center justify-between">
                    <span>ML-KEM-1024 (Kyber-1024)</span>
                    <span className="text-emerald-400 text-[10px]">256-bit PQC</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div className="bg-cyan-400 h-full w-[94%]"></div>
                  </div>
                </div>

                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800">
                  <div className="text-slate-400 text-[11px] mb-1">Digital Signature Standard</div>
                  <div className="text-teal-300 font-semibold flex items-center justify-between">
                    <span>ML-DSA-87 (Dilithium-5)</span>
                    <span className="text-emerald-400 text-[10px]">Active</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div className="bg-teal-400 h-full w-[100%]"></div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-center">
                    <div className="text-slate-500 text-[10px] uppercase">Latency Overhead</div>
                    <div className="text-lg font-bold text-white mt-0.5">0.84 ms</div>
                  </div>
                  <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-center">
                    <div className="text-slate-500 text-[10px] uppercase">Quantum Security Margin</div>
                    <div className="text-lg font-bold text-emerald-400 mt-0.5">&gt; 256 bits</div>
                  </div>
                </div>
              </div>

              {/* Demo CTA Banner inside visual */}
              <div className="mt-5 p-3.5 rounded-xl bg-gradient-to-r from-cyan-950/60 to-slate-900 border border-cyan-500/30 flex items-center justify-between">
                <div className="text-xs">
                  <div className="font-semibold text-slate-200">See QGuard in Action</div>
                  <div className="text-slate-400 text-[11px]">Live architectural walk-through</div>
                </div>
                <button
                  onClick={onOpenBooking}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors"
                >
                  Book Slot
                </button>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
