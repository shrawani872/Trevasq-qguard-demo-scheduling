import React from 'react';
import { User, Mail, Building, Briefcase, Phone, ArrowRight } from 'lucide-react';

export default function Step1Details({ formData, updateFormData, onNext }) {
  const [errors, setErrors] = React.useState({});

  const validate = () => {
    const errs = {};
    if (!formData.name || formData.name.trim().length < 2) {
      errs.name = "Full name is required (at least 2 characters).";
    }
    if (!formData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = "Valid corporate work email address is required.";
    }
    if (!formData.company || formData.company.trim().length < 2) {
      errs.company = "Company / organization name is required.";
    }
    if (!formData.job_title || formData.job_title.trim().length < 2) {
      errs.job_title = "Professional job title is required.";
    }
    if (formData.phone && !/^\+?[\d\s\-().]{7,30}$/.test(formData.phone.trim())) {
      errs.phone = "Invalid phone number format.";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      onNext();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="text-center sm:text-left mb-6">
        <h3 className="text-xl font-bold text-white">Attendee Information</h3>
        <p className="text-xs text-slate-400 mt-1">
          Tell us about yourself and your organization. No account creation required.
        </p>
      </div>

      {/* Name */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
          Full Name <span className="text-cyan-400">*</span>
        </label>
        <div className="relative">
          <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            required
            autoComplete="name"
            placeholder="e.g. Dr. Sarah Connor"
            value={formData.name}
            onChange={(e) => updateFormData({ name: e.target.value })}
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/90 border ${
              errors.name ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-700 focus:border-cyan-400 focus:ring-cyan-400/20'
            } text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all`}
          />
        </div>
        {errors.name && <p className="text-[11px] text-rose-400 mt-1">{errors.name}</p>}
      </div>

      {/* Work Email */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
          Work Email <span className="text-cyan-400">*</span>
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="s.connor@cyberdyne.com"
            value={formData.email}
            onChange={(e) => updateFormData({ email: e.target.value })}
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/90 border ${
              errors.email ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-700 focus:border-cyan-400 focus:ring-cyan-400/20'
            } text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all`}
          />
        </div>
        {errors.email && <p className="text-[11px] text-rose-400 mt-1">{errors.email}</p>}
      </div>

      {/* Company & Job Title */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
            Company <span className="text-cyan-400">*</span>
          </label>
          <div className="relative">
            <Building className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              required
              autoComplete="organization"
              placeholder="Cyberdyne Systems"
              value={formData.company}
              onChange={(e) => updateFormData({ company: e.target.value })}
              className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/90 border ${
                errors.company ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-700 focus:border-cyan-400 focus:ring-cyan-400/20'
              } text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all`}
            />
          </div>
          {errors.company && <p className="text-[11px] text-rose-400 mt-1">{errors.company}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
            Job Title <span className="text-cyan-400">*</span>
          </label>
          <div className="relative">
            <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              required
              autoComplete="organization-title"
              placeholder="Chief Information Security Officer"
              value={formData.job_title}
              onChange={(e) => updateFormData({ job_title: e.target.value })}
              className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/90 border ${
                errors.job_title ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-700 focus:border-cyan-400 focus:ring-cyan-400/20'
              } text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all`}
            />
          </div>
          {errors.job_title && <p className="text-[11px] text-rose-400 mt-1">{errors.job_title}</p>}
        </div>
      </div>

      {/* Phone (Optional) */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
          Phone Number <span className="text-slate-500 text-[10px] lowercase font-normal">(optional)</span>
        </label>
        <div className="relative">
          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="tel"
            autoComplete="tel"
            placeholder="+1 (555) 019-2834"
            value={formData.phone || ''}
            onChange={(e) => updateFormData({ phone: e.target.value })}
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/90 border ${
              errors.phone ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-700 focus:border-cyan-400 focus:ring-cyan-400/20'
            } text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all`}
          />
        </div>
        {errors.phone && <p className="text-[11px] text-rose-400 mt-1">{errors.phone}</p>}
      </div>

      {/* Submit / Next Button */}
      <div className="pt-4 flex justify-end">
        <button
          type="submit"
          className="flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-slate-950 bg-gradient-to-r from-cyan-400 to-teal-300 hover:from-cyan-300 hover:to-teal-200 shadow-lg shadow-cyan-500/20 active:scale-95 transition-all"
        >
          <span>Select Date & Time</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </form>
  );
}
