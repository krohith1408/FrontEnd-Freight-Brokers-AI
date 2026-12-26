import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Truck, 
  Train, 
  Gauge, 
  Radio, 
  Compass, 
  Activity, 
  Fuel, 
  ShieldCheck, 
  Zap, 
  Play, 
  Pause
} from 'lucide-react';
import { freightImages } from '../../assets/images';

export default function TechVehicleBanner() {
  const [activeTab, setActiveTab] = useState('all');
  const [isPlaying, setIsPlaying] = useState(true);
  const [telemetry, setTelemetry] = useState({
    truckSpeed: 64,
    trainSpeed: 52,
    fuelEconomy: '6.8 mpg',
    railElevation: '4,280 ft'
  });

  // Dynamic telemetry tick
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setTelemetry(prev => ({
        truckSpeed: Math.floor(62 + Math.random() * 5),
        trainSpeed: Math.floor(50 + Math.random() * 4),
        fuelEconomy: (6.7 + Math.random() * 0.3).toFixed(1) + ' mpg',
        railElevation: (4280 + Math.floor(Math.random() * 20)) + ' ft'
      }));
    }, 2500);
    return () => clearInterval(interval);
  }, [isPlaying]);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0F172A] text-white p-5 border border-slate-700/60 shadow-xl mb-6">
      {/* High-Tech Background HUD Grid & Scanlines */}
      <div className="absolute inset-0 tech-grid-dark opacity-30 pointer-events-none" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header & Telemetry Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-700/70">
        <div className="flex items-center space-x-3">
          <div className="relative">
            <div className="w-3 h-3 rounded-full bg-emerald-400 animate-ping absolute -top-0.5 -left-0.5" />
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 relative" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-mono tracking-widest text-blue-400 font-semibold">
                US NATIONAL FREIGHT TELEMETRY HUD
              </span>
              <span className="px-1.5 py-0.5 text-[10px] bg-blue-500/20 text-blue-300 rounded font-mono border border-blue-500/40">
                LIVE GPS v4.2
              </span>
            </div>
            <p className="text-sm font-medium text-slate-300">
              Fleet overview: Interstate Semi-Trucks • Transcontinental Freight Rail
            </p>
          </div>
        </div>

        {/* Action Controls & Mode Selector */}
        <div className="flex items-center gap-2">
          <div className="bg-slate-900/80 p-1 rounded-lg border border-slate-700 flex items-center text-xs">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-2.5 py-1 rounded transition-all ${activeTab === 'all' ? 'bg-blue-600 text-white font-medium shadow' : 'text-slate-400 hover:text-white'}`}
            >
              All US Fleets
            </button>
            <button
              onClick={() => setActiveTab('truck')}
              className={`px-2.5 py-1 rounded transition-all flex items-center gap-1 ${activeTab === 'truck' ? 'bg-blue-600 text-white font-medium shadow' : 'text-slate-400 hover:text-white'}`}
            >
              <Truck className="w-3.5 h-3.5" /> Class-8 Semi
            </button>
            <button
              onClick={() => setActiveTab('train')}
              className={`px-2.5 py-1 rounded transition-all flex items-center gap-1 ${activeTab === 'train' ? 'bg-orange-600 text-white font-medium shadow' : 'text-slate-400 hover:text-white'}`}
            >
              <Train className="w-3.5 h-3.5" /> Freight Rail
            </button>
          </div>

          <button
            onClick={() => setIsPlaying(!isPlaying)}
            title={isPlaying ? 'Pause telemetry animation' : 'Resume animation'}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 hover:text-white transition"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Vehicle Showcase Animation Grid */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        
        {/* CARD 1: Class 8 US Semi-Truck / Highway Corridor */}
        {(activeTab === 'all' || activeTab === 'truck') && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`relative group overflow-hidden rounded-xl bg-slate-800/90 border border-blue-500/30 hover:border-blue-400/70 transition-all ${activeTab === 'truck' ? 'md:col-span-2' : ''}`}
          >
            <div className="h-44 relative overflow-hidden">
              <img 
                src={freightImages.truckHighway} 
                alt="US Long Haul Semi-Truck"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
              
              {/* Animated Highway Line Indicator */}
              {isPlaying && (
                <div className="absolute bottom-2 left-0 right-0 h-1 bg-blue-500/30 overflow-hidden">
                  <motion.div 
                    animate={{ x: ['-100%', '100%'] }} 
                    transition={{ repeat: Infinity, duration: 2.2, ease: 'linear' }}
                    className="w-1/3 h-full bg-gradient-to-r from-transparent via-cyan-400 to-transparent"
                  />
                </div>
              )}

              {/* Status Badge */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/85 backdrop-blur border border-blue-500/40 text-[11px] font-mono text-cyan-300">
                <Truck className="w-3.5 h-3.5 text-blue-400 animate-bounce" />
                <span>OTR 53' KENWORTH T680</span>
              </div>

              {/* Speed HUD */}
              <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-blue-600/90 text-white text-xs font-mono font-bold tracking-wider">
                {telemetry.truckSpeed} MPH
              </div>

              {/* Live Overlay Details */}
              <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                <div>
                  <p className="text-xs text-blue-300 font-mono">CORRIDOR: I-55 S → I-35 S</p>
                  <h4 className="text-sm font-bold text-white tracking-wide">Chicago, IL → Dallas, TX</h4>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block font-mono">TEMP SETPOINT</span>
                  <span className="text-xs font-mono font-bold text-emerald-400">-10°F Continuous</span>
                </div>
              </div>
            </div>

            {/* Bottom Telemetry Ticker */}
            <div className="p-3 bg-slate-900/90 border-t border-slate-700/50 grid grid-cols-3 gap-2 text-center text-xs font-mono">
              <div>
                <span className="text-slate-400 text-[10px] block">PAYLOAD</span>
                <span className="font-semibold text-slate-200">41,200 lbs</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">FUEL ECON</span>
                <span className="font-semibold text-cyan-300">{telemetry.fuelEconomy}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">ELD HOURS</span>
                <span className="font-semibold text-emerald-400">8.2 / 11 hrs</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* CARD 2: Class-1 US Freight Train / Intermodal Rail ("figth train") */}
        {(activeTab === 'all' || activeTab === 'train') && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className={`relative group overflow-hidden rounded-xl bg-slate-800/90 border border-orange-500/30 hover:border-orange-400/70 transition-all ${activeTab === 'train' ? 'md:col-span-2' : ''}`}
          >
            <div className="h-44 relative overflow-hidden">
              <img 
                src={freightImages.freightTrainRail} 
                alt="US Freight Train Intermodal"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
              
              {/* Rail Vibration & Signal Light */}
              {isPlaying && (
                <div className="absolute bottom-2 left-0 right-0 h-1 bg-orange-500/30 overflow-hidden">
                  <motion.div 
                    animate={{ x: ['-100%', '100%'] }} 
                    transition={{ repeat: Infinity, duration: 3.5, ease: 'linear' }}
                    className="w-1/2 h-full bg-gradient-to-r from-transparent via-orange-400 to-transparent"
                  />
                </div>
              )}

              {/* Status Badge */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/85 backdrop-blur border border-orange-500/40 text-[11px] font-mono text-orange-300">
                <Train className="w-3.5 h-3.5 text-orange-400" />
                <span>BNSF DIESEL DOUBLE-STACK</span>
              </div>

              {/* Speed HUD */}
              <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-orange-600/90 text-white text-xs font-mono font-bold tracking-wider">
                {telemetry.trainSpeed} MPH
              </div>

              {/* Live Overlay Details */}
              <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                <div>
                  <p className="text-xs text-orange-300 font-mono">TRANSCON RAIL MAINLINE</p>
                  <h4 className="text-sm font-bold text-white tracking-wide">Long Beach Port → Chicago Hub</h4>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block font-mono">CONSIST</span>
                  <span className="text-xs font-mono font-bold text-yellow-400">114 Containers</span>
                </div>
              </div>
            </div>

            {/* Bottom Telemetry Ticker */}
            <div className="p-3 bg-slate-900/90 border-t border-slate-700/50 grid grid-cols-3 gap-2 text-center text-xs font-mono">
              <div>
                <span className="text-slate-400 text-[10px] block">TOTAL MASS</span>
                <span className="font-semibold text-slate-200">5.4M lbs</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">ELEVATION</span>
                <span className="font-semibold text-orange-300">{telemetry.railElevation}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">CARBON SAVINGS</span>
                <span className="font-semibold text-emerald-400">67% vs OTR</span>
              </div>
            </div>
          </motion.div>
        )}

      </div>

      {/* High-Tech Terminal Footer Ticker */}
      <div className="relative z-10 mt-4 pt-3 border-t border-slate-700/60 flex flex-wrap items-center justify-between text-xs font-mono text-slate-400">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 text-blue-400">
            <Radio className="w-3.5 h-3.5 animate-pulse" /> FMCSA SAFER: SYNCHRONIZED
          </span>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span className="flex items-center gap-1.5 text-emerald-400">
            <Activity className="w-3.5 h-3.5" /> 22 ACTIVE LOADS EN ROUTE
          </span>
          <span className="hidden md:inline text-slate-600">|</span>
          <span className="hidden md:flex items-center gap-1.5 text-slate-300">
            <Compass className="w-3.5 h-3.5" /> US CENTRAL TIME: 13:42 CST
          </span>
        </div>
      </div>
    </div>
  );
}
