import React from 'react';
import { Shield, Sparkles, Calendar, KeyRound } from 'lucide-react';

export default function Navbar({ onOpenBooking, onOpenManage }) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-[#080c14]/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Logo */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 border border-cyan-500/30 text-cyan-400">
            <Shield className="w-5 h-5" />
            <div className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping"></div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg tracking-tight text-white font-mono">TREVASQ</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-medium">QGuard</span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium hidden sm:block">Quantum-Safe Enterprise Defense</p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
          <a href="#overview" className="hover:text-cyan-400 transition-colors">Platform Overview</a>
          <a href="#standards" className="hover:text-cyan-400 transition-colors">NIST PQC Standards</a>
          <a href="#architecture" className="hover:text-cyan-400 transition-colors">Lattice Security</a>
          <a href="#proof" className="hover:text-cyan-400 transition-colors">Enterprise Telemetry</a>
        </nav>

        {/* CTA Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenManage}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-slate-800/80 hover:bg-slate-800 hover:text-white border border-slate-700/80 hover:border-cyan-500/40 transition-all duration-150"
            title="View all your previous bookings, reschedule, or cancel"
          >
            <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
            <span>My Bookings</span>
          </button>

          <button
            onClick={onOpenBooking}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-teal-300 hover:from-cyan-300 hover:to-teal-200 shadow-lg shadow-cyan-500/20 active:scale-95 transition-all duration-150"
          >
            <Calendar className="w-4 h-4 text-slate-950" />
            <span>Schedule a Demo</span>
          </button>
        </div>
      </div>
    </header>
  );
}
