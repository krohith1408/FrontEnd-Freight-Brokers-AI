import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  Gift,
  Lock,
  MessageSquarePlus,
  Rocket,
  Shield,
} from 'lucide-react';
import {
  createPilot,
  getRfqChecklist,
  getTrialTerms,
  getUsageMetering,
  inviteAgencyUser,
  setupAgency,
  submitFeedback,
  submitLead,
  updateAgencyRetention,
} from '../api';

export default function GrowthAndAdmin() {
  const [tab, setTab] = useState('agency');
  const [agencyName, setAgencyName] = useState('SMEC Brokerage LLC');
  const [adminEmail, setAdminEmail] = useState('admin@smecfreight.com');
  const [adminName, setAdminName] = useState('Alex Vance');
  const [activeRole, setActiveRole] = useState('ADMIN');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('BROKER');
  const [team, setTeam] = useState([
    { name: 'Alex Vance', email: 'admin@smecfreight.com', role: 'ADMIN' },
    { name: 'Maya Lin', email: 'maya@smecfreight.com', role: 'BROKER' },
    { name: 'Jordan Lee', email: 'jordan@smecfreight.com', role: 'VIEWER' },
  ]);
  const [retentionDays, setRetentionDays] = useState(365);
  const [trialTerms, setTrialTerms] = useState(null);
  const [metering, setMetering] = useState(null);
  const [pilotForm, setPilotForm] = useState({ company_name: '', contact_email: '', baseline_rfqs_per_month: 150, success_criteria: 'Under 2 min quote turnaround' });
  const [feedback, setFeedback] = useState('');
  const [rating, setRating] = useState(5);
  const [leadForm, setLeadForm] = useState({ name: '', email: '', company: '', referral_code: '', consent_given: false });
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    getTrialTerms().then(setTrialTerms).catch(() => {});
    getUsageMetering().then(setMetering).catch(() => {});
  }, []);

  const handleAgencySetup = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await setupAgency({ company_name: agencyName, admin_email: adminEmail, admin_name: adminName, retention_days: Number(retentionDays) });
      setStatusMsg(`Agency "${agencyName}" initialized with ADMIN ${adminEmail}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Agency setup failed.');
    }
  };

  const inviteMember = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await inviteAgencyUser({ email: inviteEmail.trim(), name: inviteName || inviteEmail.split('@')[0], role: inviteRole }, activeRole);
      setTeam((prev) => [...prev, { name: inviteName || inviteEmail.split('@')[0], email: inviteEmail.trim(), role: inviteRole }]);
      setStatusMsg(`Invited ${inviteEmail} as ${inviteRole}.`);
      setInviteEmail('');
      setInviteName('');
    } catch (err) {
      setErrorMsg(err.message || 'Invite failed (requires ADMIN role).');
    }
  };

  const handleRetentionSave = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await updateAgencyRetention(retentionDays, activeRole);
      setStatusMsg(`Updated data retention policy to ${retentionDays} days.`);
    } catch (err) {
      setErrorMsg(err.message || 'Retention update failed.');
    }
  };

  const downloadChecklist = async () => {
    setErrorMsg('');
    try {
      const data = await getRfqChecklist();
      const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'rfq-checklist.txt';
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Downloaded RFQ checklist from backend.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not download RFQ checklist.');
    }
  };

  const handlePilotSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await createPilot(pilotForm);
      setStatusMsg(`Pilot onboarding created for ${pilotForm.company_name}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Pilot onboarding failed.');
    }
  };

  const handleFeedbackSubmit = async () => {
    if (!feedback.trim()) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await submitFeedback({ task_name: 'Quote Review', rating: Number(rating), comments: feedback });
      setStatusMsg('In-app feedback submitted to backend.');
      setFeedback('');
    } catch (err) {
      setErrorMsg(err.message || 'Feedback submission failed.');
    }
  };

  const submitLeadForm = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await submitLead(leadForm);
      setStatusMsg(`Demo lead captured for ${leadForm.email}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Lead submission failed.');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-violet-900 via-purple-900 to-slate-900 p-5 text-white shadow-md">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-purple-300">
            Agency RBAC, Metering &amp; Commercial APIs
          </p>
          <h1 className="mt-1 text-2xl font-bold">Agency, Roles &amp; Commercial Growth</h1>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/15 bg-white/10 p-1 text-xs font-semibold">
          {[
            ['agency', 'Agency & RBAC'],
            ['pilot', 'Pilot, Metering & Feedback'],
            ['growth', 'Checklist & Lead Capture'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg px-3 py-1.5 transition ${tab === id ? 'bg-white text-purple-900 shadow-sm' : 'text-white/80 hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {errorMsg && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMsg}</p>}
      {statusMsg && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={16} /> {statusMsg}</p>}

      {tab === 'agency' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><Building2 size={17} className="text-blue-600" /> Agency Setup &amp; Team (`POST /api/v1/agency/setup` &amp; `users`)</h2>
            <form onSubmit={handleAgencySetup} className="grid gap-2.5 text-xs sm:grid-cols-3">
              <input value={agencyName} onChange={(e) => setAgencyName(e.target.value)} placeholder="Company Name" className="rounded-lg border px-3 py-2 text-sm" />
              <input value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Admin Name" className="rounded-lg border px-3 py-2 text-sm" />
              <input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="Admin Email" className="rounded-lg border px-3 py-2 text-sm" />
              <button type="submit" className="sm:col-span-3 rounded-lg bg-slate-900 px-3.5 py-2 font-semibold text-white">Save Agency Setup</button>
            </form>

            <form onSubmit={inviteMember} className="grid gap-2 sm:grid-cols-4 border-t pt-4 text-xs">
              <input placeholder="Name" value={inviteName} onChange={(e) => setInviteName(e.target.value)} className="rounded-lg border px-2.5 py-2" />
              <input type="email" required placeholder="Teammate Email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="rounded-lg border px-2.5 py-2" />
              <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)} className="rounded-lg border px-2.5 py-2">
                <option value="ADMIN">ADMIN</option>
                <option value="BROKER">BROKER</option>
                <option value="VIEWER">VIEWER</option>
              </select>
              <button type="submit" className="rounded-lg bg-blue-700 px-3 py-2 font-semibold text-white">Invite User</button>
            </form>

            <div className="space-y-2 text-xs">
              {team.map((m) => (
                <div key={m.email} className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5">
                  <div><p className="font-semibold text-slate-900">{m.name}</p><p className="text-slate-500">{m.email}</p></div>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 font-semibold text-blue-800">{m.role}</span>
                </div>
              ))}
            </div>
          </section>

          <div className="space-y-5">
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-slate-900"><Shield size={17} className="text-emerald-600" /> Active RBAC Header (`X-User-Role`)</h2>
              <div className="mt-3 flex gap-2">
                {['ADMIN', 'BROKER', 'VIEWER'].map((role) => (
                  <button key={role} type="button" onClick={() => setActiveRole(role)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${activeRole === role ? 'bg-emerald-600 text-white' : 'border bg-slate-50 text-slate-700'}`}>
                    {role}
                  </button>
                ))}
              </div>
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                Requests to `/api/v1/agency/users` and `/api/v1/agency/retention` send `X-User-Role: {activeRole}`.
              </p>
            </section>

            <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-3">
              <h2 className="flex items-center gap-2 font-bold text-slate-900"><Lock size={17} className="text-rose-600" /> Data Retention (`PATCH /api/v1/agency/retention`)</h2>
              <div className="flex gap-2">
                <input type="number" value={retentionDays} onChange={(e) => setRetentionDays(Number(e.target.value))} className="flex-1 rounded-lg border px-3 py-2 text-sm" />
                <button type="button" onClick={handleRetentionSave} className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700">Update Retention</button>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'pilot' && (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="font-bold text-slate-900">Transparent Trial Terms (`GET /api/v1/trial-terms`)</h2>
              <div className="mt-3 space-y-1 text-xs text-slate-700">
                <p><b>Trial Duration:</b> {trialTerms?.trial_days ?? 14} days</p>
                <p><b>RFQ Allowance:</b> {trialTerms?.max_rfqs ?? 100} RFQs</p>
                <p><b>Terms:</b> {trialTerms?.summary || 'No forced TMS migration; cancel anytime.'}</p>
              </div>
            </section>

            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="font-bold text-slate-900">Usage &amp; AI Cost Metering (`GET /api/v1/usage/metering`)</h2>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-slate-50 p-2.5">Emails: <b>{metering?.emails_processed ?? 0}</b></div>
                <div className="rounded-lg bg-slate-50 p-2.5">RFQs: <b>{metering?.rfqs_created ?? 0}</b></div>
                <div className="rounded-lg bg-slate-50 p-2.5">Quotes: <b>{metering?.quotes_generated ?? 0}</b></div>
                <div className="rounded-lg bg-slate-50 p-2.5">Loads: <b>{metering?.loads_created ?? 0}</b></div>
              </div>
            </section>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-slate-900"><Gift size={17} className="text-emerald-600" /> Pilot Onboarding (`POST /api/v1/pilots`)</h2>
              <form onSubmit={handlePilotSubmit} className="mt-3 space-y-2.5 text-xs">
                <input required placeholder="Company Name" value={pilotForm.company_name} onChange={(e) => setPilotForm({ ...pilotForm, company_name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
                <input required type="email" placeholder="Contact Email" value={pilotForm.contact_email} onChange={(e) => setPilotForm({ ...pilotForm, contact_email: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
                <input type="number" placeholder="Baseline RFQs / Month" value={pilotForm.baseline_rfqs_per_month} onChange={(e) => setPilotForm({ ...pilotForm, baseline_rfqs_per_month: Number(e.target.value) })} className="w-full rounded-lg border px-3 py-2 text-sm" />
                <input placeholder="Success Criteria" value={pilotForm.success_criteria} onChange={(e) => setPilotForm({ ...pilotForm, success_criteria: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
                <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white">Create Pilot</button>
              </form>
            </section>

            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-slate-900"><MessageSquarePlus size={17} className="text-blue-600" /> In-App Task Feedback (`POST /api/v1/feedback`)</h2>
              <div className="mt-3 space-y-2.5 text-xs">
                <label className="block">Rating (1–5)<input type="number" min="1" max="5" value={rating} onChange={(e) => setRating(e.target.value)} className="mt-1 w-24 rounded-lg border px-2.5 py-1.5 text-sm" /></label>
                <textarea rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Feedback on Quote Review, Dispatch, or Routing…" className="w-full rounded-lg border p-2.5 text-xs" />
                <button type="button" onClick={handleFeedbackSubmit} className="rounded-lg bg-blue-700 px-3.5 py-2 font-semibold text-white">Submit Feedback</button>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'growth' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><Download size={17} className="text-blue-600" /> Downloadable RFQ Checklist (`GET /api/v1/tools/rfq-checklist`)</h2>
            <p className="mt-2 text-xs text-slate-600">Fetch the practical spot RFQ verification checklist directly from the backend API.</p>
            <button type="button" onClick={downloadChecklist} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
              <Download size={14} /> Download RFQ Checklist
            </button>
          </section>

          <section className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><Rocket size={17} className="text-purple-600" /> Demo Lead &amp; Referral Capture (`POST /api/v1/leads`)</h2>
            <form onSubmit={submitLeadForm} className="mt-3 space-y-2.5 text-xs">
              <input required placeholder="Full Name" value={leadForm.name} onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
              <input required type="email" placeholder="Work Email" value={leadForm.email} onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Company" value={leadForm.company} onChange={(e) => setLeadForm({ ...leadForm, company: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
              <input placeholder="Referral Code (Optional)" value={leadForm.referral_code} onChange={(e) => setLeadForm({ ...leadForm, referral_code: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
              <label className="flex items-center gap-2 text-slate-600">
                <input type="checkbox" checked={leadForm.consent_given} onChange={(e) => setLeadForm({ ...leadForm, consent_given: e.target.checked })} required />
                Consent given for demo follow-up.
              </label>
              <button type="submit" className="rounded-lg bg-purple-700 px-4 py-2 font-semibold text-white hover:bg-purple-800">Submit Lead</button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
