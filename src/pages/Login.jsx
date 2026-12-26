import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Truck,
  Train,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { freightImages } from '../assets/images';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('broker@freightiq.com');
  const [password, setPassword] = useState('••••••••••••');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      onLogin();
    }, 600);
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 bg-[#0F172A] overflow-hidden">
      {/* High-Tech Background with Highway & Train Imagery */}
      <div className="absolute inset-0 z-0">
        <img
          src={freightImages.truckNight}
          alt="US Freight Highway at Night"
          className="w-full h-full object-cover opacity-25 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/85 to-[#0F172A]/90" />
        <div className="absolute inset-0 tech-grid-dark opacity-40" />
      </div>

      {/* Animated Moving Vehicles along the Horizon */}
      <div className="absolute bottom-6 left-0 right-0 z-0 overflow-hidden pointer-events-none opacity-40">
        <div className="relative h-12 w-full border-b border-slate-700/60">
          <motion.div
            animate={{ x: ['-20%', '120%'] }}
            transition={{ repeat: Infinity, duration: 16, ease: 'linear' }}
            className="absolute -top-3 flex items-center gap-1.5 text-blue-400 font-mono text-xs"
          >
            <Truck className="w-6 h-6 text-blue-400" />
            <span className="hidden sm:inline text-[10px] bg-slate-900/80 px-1 rounded border border-blue-500/30">
              KENWORTH T680 (I-80 W)
            </span>
          </motion.div>

          <motion.div
            animate={{ x: ['120%', '-30%'] }}
            transition={{ repeat: Infinity, duration: 24, ease: 'linear' }}
            className="absolute top-2 flex items-center gap-1.5 text-orange-400 font-mono text-xs"
          >
            <Train className="w-5 h-5 text-orange-400" />
            <span className="hidden sm:inline text-[10px] bg-slate-900/80 px-1 rounded border border-orange-500/30">
              BNSF DOUBLE-STACK (TRANSCON)
            </span>
          </motion.div>
        </div>
      </div>

      {/* Centered Login Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative z-10 w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl border border-slate-100/90 text-[#0F172A]"
      >
        <div className="text-center space-y-2 mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 mx-auto flex items-center justify-center text-white shadow-xl shadow-blue-600/30">
            <Truck className="w-8 h-8 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center justify-center gap-1.5 mt-2">
              <h1 className="text-2xl font-black tracking-tight text-slate-900 font-sans">
                Freight<span className="text-blue-600">IQ</span>
              </h1>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-bold border border-purple-200">
                AI
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              AI-Powered US Freight Broker Operations Platform
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-xs font-semibold text-slate-700">
            Broker Email
            <div className="relative mt-1.5">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </label>

          <label className="block text-xs font-semibold text-slate-700">
            Password
            <div className="relative mt-1.5">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:from-blue-800 hover:to-indigo-700 transition disabled:opacity-60"
          >
            {isLoading ? 'Signing in…' : <>Sign In <ArrowRight className="w-4 h-4" /></>}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Protected US Freight Operations Portal</span>
        </div>
      </motion.div>
    </div>
  );
}
