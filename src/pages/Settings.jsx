import React, { useState } from 'react';
import { 
  Settings as SettingsIcon, 
  Building, 
  Users, 
  Mail, 
  Percent, 
  ShieldCheck, 
  Key, 
  Save, 
  Check, 
  AlertTriangle,
  Database
} from 'lucide-react';

export default function Settings() {
  const [minMarginPercent, setMinMarginPercent] = useState(12);
  const [minMarginDollars, setMinMarginDollars] = useState(120);
  const [requireApprovalBelowMin, setRequireApprovalBelowMin] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">System & Operations Settings</h2>
          <p className="text-sm text-[#64748B]">
            Configure company credentials, margin safety guardrails, AI ingestion, and API keys
          </p>
        </div>

        <button
          onClick={handleSave}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md shadow-blue-600/20 flex items-center gap-1.5 transition"
        >
          {savedSuccess ? <Check className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
          <span>{savedSuccess ? 'Settings Saved!' : 'Save Changes'}</span>
        </button>
      </div>

      {/* Grid Settings Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* SECTION 1: Margin Rules & Protection (Crucial Rule) */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Margin Guardrail Rules</h3>
              <p className="text-xs text-slate-500">Prevent quotes below profitable threshold</p>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="text-slate-700 font-semibold block mb-1">
                Minimum Required Margin Percentage (%)
              </label>
              <input
                type="number"
                value={minMarginPercent}
                onChange={(e) => setMinMarginPercent(Number(e.target.value))}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 font-bold"
              />
              <p className="text-[11px] text-slate-400 mt-1">Quotes below this percentage will trigger mandatory approval</p>
            </div>

            <div>
              <label className="text-slate-700 font-semibold block mb-1">
                Minimum Gross Margin Floor ($)
              </label>
              <input
                type="number"
                value={minMarginDollars}
                onChange={(e) => setMinMarginDollars(Number(e.target.value))}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 font-bold"
              />
              <p className="text-[11px] text-slate-400 mt-1">Absolute minimum dollar profit per load</p>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span className="font-semibold text-slate-800 block">Strict Block on Below-Margin Quotes</span>
                <span className="text-[11px] text-slate-500">Disable "Approve & Send" without authorized override</span>
              </div>
              <input 
                type="checkbox"
                checked={requireApprovalBelowMin}
                onChange={(e) => setRequireApprovalBelowMin(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: Company Profile & FMCSA Authority */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-700">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Freight Brokerage Authority</h3>
              <p className="text-xs text-slate-500">FMCSA property broker license</p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-700 font-semibold block mb-1">Brokerage Legal Entity</label>
              <input 
                type="text" 
                defaultValue="FreightIQ Logistics Solutions LLC" 
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-700 font-semibold block mb-1">Broker MC Number</label>
                <input 
                  type="text" 
                  defaultValue="MC-994821" 
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800"
                />
              </div>
              <div>
                <label className="text-slate-700 font-semibold block mb-1">USDOT Number</label>
                <input 
                  type="text" 
                  defaultValue="DOT-389104" 
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800"
                />
              </div>
            </div>
            <div>
              <label className="text-slate-700 font-semibold block mb-1">BMC-84 Surety Bond Status</label>
              <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between text-emerald-800 font-medium">
                <span>$75,000 Broker Bond Active</span>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: Connected Inboxes & Ingestion */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="p-2 rounded-xl bg-purple-50 text-purple-700">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Connected RFQ Inboxes</h3>
              <p className="text-xs text-slate-500">Auto-parse incoming shipper freight requests</p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-800 block">quotes@freightiq.com</span>
                <span className="text-[11px] text-slate-500">Google Workspace IMAP • Auto AI Ingestion</span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700">
                Connected
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-800 block">rfq-intake@freightiq.com</span>
                <span className="text-[11px] text-slate-500">Microsoft Exchange 365</span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700">
                Connected
              </span>
            </div>
          </div>
        </div>

        {/* SECTION 4: API Keys & External Load Boards */}
        <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">API Keys & Load Boards</h3>
              <p className="text-xs text-slate-500">DAT One, Truckstop.com, Greenscreens.ai</p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-700 font-semibold block mb-1">DAT Freight & Analytics API</label>
              <input 
                type="password" 
                defaultValue="sk_live_dat_8839104810293" 
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800"
              />
            </div>

            <div>
              <label className="text-slate-700 font-semibold block mb-1">FMCSA SAFER Web Service Key</label>
              <input 
                type="password" 
                defaultValue="fmcsa_gov_key_771920391" 
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800"
              />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
