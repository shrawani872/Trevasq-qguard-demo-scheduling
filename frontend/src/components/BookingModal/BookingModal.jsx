import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import Step1Details from './Step1Details';
import Step2DateTime from './Step2DateTime';
import Step3Review from './Step3Review';
import Step4Confirmation from './Step4Confirmation';

export default function BookingModal({ isOpen, onClose, onToast, onOpenManage }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    job_title: '',
    phone: '',
    timezone: '',
    selectedDate: '',
    selectedSlot: null,
    start_time_utc: ''
  });
  const [bookingResult, setBookingResult] = useState(null);

  if (!isOpen) return null;

  const updateFormData = (fields) => {
    setFormData((prev) => ({ ...prev, ...fields }));
  };

  const handleBookingSuccess = (result) => {
    setBookingResult(result);
    setStep(4);
    if (onToast) onToast("Demo booking confirmed successfully!", "success");
  };

  const handleReset = () => {
    setStep(1);
    setFormData({
      name: '',
      email: '',
      company: '',
      job_title: '',
      phone: '',
      timezone: '',
      selectedDate: '',
      selectedSlot: null,
      start_time_utc: ''
    });
    setBookingResult(null);
  };

  const steps = [
    { num: 1, label: 'Visitor Details' },
    { num: 2, label: 'Date & Time' },
    { num: 3, label: 'Review' },
    { num: 4, label: 'Confirmed' }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
    >
      <div className="relative w-full max-w-2xl bg-[#0e1626] border border-cyan-500/30 rounded-2xl shadow-2xl shadow-cyan-950/60 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Top Header & Progress Bar */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-800/80 bg-slate-950/50">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse"></span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 font-mono">
                TrevasQ QGuard Demo Scheduling
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Stepper tracker */}
          <div className="grid grid-cols-4 gap-2">
            {steps.map((s) => {
              const isDone = step > s.num;
              const isActive = step === s.num;
              return (
                <div key={s.num} className="flex flex-col items-center">
                  <div
                    className={`w-full h-1.5 rounded-full transition-all duration-300 ${
                      isDone
                        ? 'bg-emerald-400'
                        : isActive
                        ? 'bg-cyan-400 shadow-sm shadow-cyan-400'
                        : 'bg-slate-800'
                    }`}
                  />
                  <div className="flex items-center gap-1 mt-2">
                    {isDone ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <span className={`text-[10px] font-mono font-bold ${isActive ? 'text-cyan-300' : 'text-slate-500'}`}>
                        0{s.num}
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-medium hidden sm:inline ${
                        isActive ? 'text-white font-bold' : isDone ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Modal Body with dynamic step */}
        <div className="p-6 overflow-y-auto flex-1">
          {step === 1 && (
            <Step1Details
              formData={formData}
              updateFormData={updateFormData}
              onNext={() => setStep(2)}
            />
          )}

          {step === 2 && (
            <Step2DateTime
              formData={formData}
              updateFormData={updateFormData}
              onNext={() => setStep(3)}
              onBack={() => setStep(1)}
              onError={(msg) => onToast && onToast(msg, 'error')}
            />
          )}

          {step === 3 && (
            <Step3Review
              formData={formData}
              onBack={() => setStep(2)}
              onBookingSuccess={handleBookingSuccess}
              onError={(msg) => onToast && onToast(msg, 'error')}
            />
          )}

          {step === 4 && (
            <Step4Confirmation
              bookingResult={bookingResult}
              onClose={onClose}
              onReset={handleReset}
              onOpenManage={onOpenManage}
            />
          )}
        </div>

      </div>
    </div>
  );
}
