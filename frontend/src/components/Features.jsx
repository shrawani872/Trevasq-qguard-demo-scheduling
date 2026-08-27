import React from 'react';
import { Shield, Key, Network, Activity, Lock, Cpu } from 'lucide-react';

export default function Features({ onOpenBooking }) {
  const features = [
    {
      icon: <Shield className="w-6 h-6 text-cyan-400" />,
      title: "NIST FIPS 203 Lattice Cryptography",
      description: "Implemented using Module-Lattice Key Encapsulation (ML-KEM-1024), providing proven mathematical hardness against both classical supercomputers and Shor's quantum algorithm.",
      badge: "FIPS 203"
    },
    {
      icon: <Key className="w-6 h-6 text-teal-400" />,
      title: "Hybrid Post-Quantum TLS & VPN",
      description: "Dual-layer cryptographic handshake combining classical ECDHE (X25519) with PQC (ML-KEM) to prevent compromise while maintaining backward compatibility.",
      badge: "Hybrid Agility"
    },
    {
      icon: <Network className="w-6 h-6 text-emerald-400" />,
      title: "Zero-Trust Mesh Microsegmentation",
      description: "Continuous quantum token attestation per packet stream, preventing lateral network movement and eliminating vulnerable long-lived static secrets.",
      badge: "Zero-Trust"
    },
    {
      icon: <Activity className="w-6 h-6 text-cyan-400" />,
      title: "Real-Time Quantum Entropy Telemetry",
      description: "Hardware Quantum Random Number Generation (QRNG) integration with continuous entropy health validation and automated key rotation.",
      badge: "QRNG Ready"
    },
    {
      icon: <Lock className="w-6 h-6 text-teal-400" />,
      title: "Immutable Key State & Auditing",
      description: "Cryptographically verifiable ledger of all cryptographic lifecycle operations, key revocations, and automated certificate lifecycle management.",
      badge: "Audit Grade"
    },
    {
      icon: <Cpu className="w-6 h-6 text-emerald-400" />,
      title: "Hardware Accelerated PQC Engine",
      description: "Optimized AVX-512 and ARM NEON vector instructions delivering sub-millisecond encryption performance with zero noticeable CPU tax.",
      badge: "Sub-1ms Speed"
    }
  ];

  return (
    <section id="standards" className="py-20 bg-[#080c14] border-t border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <div className="inline-block px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-semibold tracking-wider uppercase font-mono">
            Platform Capabilities
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Engineered For The Post-Quantum Era
          </h2>
          <p className="text-slate-400 text-base">
            QGuard bridges modern enterprise networks with next-generation post-quantum security standards, protecting sensitive assets from harvest attacks.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, idx) => (
            <div
              key={idx}
              className="glass-panel p-8 rounded-2xl relative group hover:border-cyan-500/40 transition-all duration-300 hover:shadow-2xl hover:shadow-cyan-500/10 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 group-hover:border-cyan-500/30 transition-colors">
                    {feature.icon}
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-slate-800/80 text-cyan-300 border border-slate-700">
                    {feature.badge}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white mb-3 group-hover:text-cyan-300 transition-colors">
                  {feature.title}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                <span>Enterprise SLA Guaranteed</span>
                <button
                  onClick={onOpenBooking}
                  className="text-cyan-400 hover:text-cyan-300 font-semibold transition-colors"
                >
                  See Demo &rarr;
                </button>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
