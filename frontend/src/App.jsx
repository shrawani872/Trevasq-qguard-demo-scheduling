import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Features from './components/Features';
import SecurityBanner from './components/SecurityBanner';
import BookingModal from './components/BookingModal/BookingModal';
import RescheduleCancelModal from './components/RescheduleCancelModal';
import Toast from './components/Toast';
import { Shield, Sparkles, Lock, ExternalLink } from 'lucide-react';

export default function App() {
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [manageToken, setManageToken] = useState('');
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((cur) => (cur?.message === message ? null : cur));
    }, 4500);
  };

  // Inspect URL for manage tokens (e.g. /#manage?token=xxx or ?token=xxx)
  useEffect(() => {
    const handleUrlTokens = () => {
      const hash = window.location.hash;
      const search = window.location.search;
      
      let token = null;
      if (hash.includes('token=')) {
        const parts = hash.split('token=');
        token = parts[1]?.split('&')[0];
      } else if (search.includes('token=')) {
        const params = new URLSearchParams(search);
        token = params.get('token');
      }

      if (token) {
        setManageToken(token);
        setManageModalOpen(true);
      }
    };

    handleUrlTokens();
    window.addEventListener('hashchange', handleUrlTokens);
    return () => window.removeEventListener('hashchange', handleUrlTokens);
  }, []);

  return (
    <div className="min-h-screen bg-[#080c14] text-slate-100 flex flex-col font-sans bg-grid-pattern selection:bg-cyan-500 selection:text-black">
      {/* Toast Notification Container */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Main Navigation */}
      <Navbar
        onOpenBooking={() => setBookingModalOpen(true)}
        onOpenManage={() => {
          setManageToken('');
          setManageModalOpen(true);
        }}
      />

      {/* Main Content Sections */}
      <main className="flex-1">
        <Hero onOpenBooking={() => setBookingModalOpen(true)} />
        <Features onOpenBooking={() => setBookingModalOpen(true)} />
        <SecurityBanner onOpenBooking={() => setBookingModalOpen(true)} />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#06090f] py-12 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <div className="font-extrabold text-white font-mono tracking-tight text-sm">TREVASQ QUANTUM SOLUTIONS</div>
              <p className="text-[11px] text-slate-500">QGuard Post-Quantum Cryptographic Suite &bull; Assessment MVP</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-slate-400">
            <button
              onClick={() => {
                setManageToken('');
                setManageModalOpen(true);
              }}
              className="hover:text-cyan-300 transition-colors flex items-center gap-1.5"
            >
              <span>My Bookings</span>
            </button>
            <a href="#overview" className="hover:text-cyan-300 transition-colors">Overview</a>
            <a href="#standards" className="hover:text-cyan-300 transition-colors">NIST PQC Specs</a>
            <button
              onClick={() => setBookingModalOpen(true)}
              className="text-cyan-400 hover:text-cyan-300 font-semibold transition-colors"
            >
              Book 30-Min Demo &rarr;
            </button>
          </div>
        </div>
      </footer>

      {/* Booking Modal */}
      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        onToast={showToast}
        onOpenManage={(token) => {
          setManageToken(token || '');
          setManageModalOpen(true);
        }}
      />

      {/* Reschedule, Cancellation & My Bookings Modal */}
      <RescheduleCancelModal
        isOpen={manageModalOpen}
        initialToken={manageToken}
        onClose={() => {
          setManageModalOpen(false);
          setManageToken('');
        }}
        onToast={showToast}
        onOpenNewBooking={() => setBookingModalOpen(true)}
      />
    </div>
  );
}
