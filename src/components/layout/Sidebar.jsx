import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Inbox, 
  FileText, 
  Truck, 
  Users, 
  Building2, 
  BarChart3, 
  Settings, 
  Cpu, 
  Radio, 
  ShieldCheck,
  Layers,
  Train,
  LogOut,
  PackageCheck
} from 'lucide-react';
import { motion } from 'framer-motion';

export default function Sidebar({ currentPage, onNavigate, onLogout }) {
  const [usZone, setUsZone] = useState('CST');

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: null },
    { id: 'inbox', label: 'RFQ Inbox', icon: Inbox, badge: null },
    { id: 'review', label: 'RFQ Review', icon: Cpu, badge: null },
    { id: 'quote-builder', label: 'Quote Builder', icon: FileText, badge: null },
    { id: 'confirmed-orders', label: 'Confirmed Orders', icon: PackageCheck, badge: null },
    { id: 'daily-operations', label: 'Daily Operations', icon: Cpu, badge: 'CSV' },
    { id: 'loads', label: 'Loads', icon: Truck, badge: null },
    { id: 'carriers', label: 'Carriers', icon: ShieldCheck, badge: null },
    { id: 'customers', label: 'Customers', icon: Users, badge: null },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, badge: null },
    { id: 'platform-hub', label: 'AI & Backlog Hub', icon: Layers, badge: 'Document' },
    { id: 'integrations-hub', label: 'Integrations & AI', icon: Radio, badge: 'Next' },
    { id: 'growth-admin', label: 'Agency & Growth', icon: Building2, badge: 'Pilot' },
    { id: 'settings', label: 'Settings', icon: Settings, badge: null },
  ];

  return (
    <aside className="w-64 bg-[#0F172A] text-slate-200 flex flex-col h-screen border-r border-slate-800 select-none z-30 shrink-0">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center space-x-3 cursor-pointer" onClick={() => onNavigate('dashboard')}>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-500/20 text-white font-black text-xl border border-blue-400/30">
            <Truck className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-white text-lg tracking-tight font-sans">
                Freight<span className="text-blue-500 font-black">IQ</span>
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-600/30 text-purple-300 border border-purple-500/40 font-bold">
                AI
              </span>
            </div>
            <p className="text-[10px] text-slate-400 tracking-wider font-mono uppercase">
              US Freight Operations
            </p>
          </div>
        </div>
      </div>

      {/* Navigation List */}
      <div className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase font-mono">
          Operations Core
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full relative flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 font-semibold'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon className={`w-4 h-4 transition-transform group-hover:scale-110 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-blue-400'}`} />
                <span>{item.label}</span>
              </div>
              
              {item.badge && (
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                  isActive 
                    ? 'bg-white/20 text-white' 
                    : item.badge === 'AI Hero'
                    ? 'bg-purple-600/30 text-purple-300 border border-purple-500/40'
                    : 'bg-blue-900/60 text-blue-300 border border-blue-700/50'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

      </div>

      {/* Footer System Status & Timezone */}
      <div className="p-4 border-t border-slate-800/90 bg-[#0c1322] space-y-3">
        {/* US Timezone selector */}
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400 font-mono text-[11px]">US Corridor Time:</span>
          <div className="flex gap-1 text-[10px] font-mono">
            {['EST', 'CST', 'MST', 'PST'].map(zone => (
              <button
                key={zone}
                onClick={() => setUsZone(zone)}
                className={`px-1.5 py-0.5 rounded transition ${
                  usZone === zone ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {zone}
              </button>
            ))}
          </div>
        </div>

        {/* Dispatcher status */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white border border-blue-400/40">
              AV
            </div>
            <div>
              <p className="text-xs font-semibold text-white leading-tight">Capt. Alex Vance</p>
              <p className="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> Senior Broker
              </p>
            </div>
          </div>
          <button 
            onClick={onLogout}
            title="Sign Out"
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-red-400 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
