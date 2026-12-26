import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileWarning,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Sunrise,
  Sun,
  Sunset,
  Upload,
  Users,
} from 'lucide-react';
import {
  approveSendCommDraft,
  compareCarrierOffers,
  createCommDraft,
  exportLoadsCsvBlob,
  exportQuotesCsvBlob,
  getCustomerRules,
  getExceptions,
  getLaneWinLossAnalytics,
  getRatesHistory,
  inviteAgencyUser,
  listAgencyUsers,
  listCarriers,
  listLoads,
  reconcileLoadInvoice,
  retryFailedQuotations,
  saveCustomerRule,
  setupAgency,
  updateAgencyRetention,
  importRatesCsv,
} from '../api';

const STAGES = [
  { id: 'morning', label: '1. Morning Setup & CSV Rates', Icon: Sunrise },
  { id: 'midday', label: '2. Midday Exceptions & Email', Icon: Sun },
  { id: 'afternoon', label: '3. Afternoon Offers & Invoices', Icon: Sparkles },
  { id: 'eod', label: '4. End-of-Day Win-Loss & CSV', Icon: Sunset },
];

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function BrokerageOperations() {
  const [stage, setStage] = useState('morning');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Stage 1: Morning Setup, CSV Rates, Customer Rules, Agency
  const [rates, setRates] = useState([]);
  const [csvFileName, setCsvFileName] = useState('');
  const [customerRules, setCustomerRules] = useState([]);
  const [ruleForm, setRuleForm] = useState({
    customer_email: '',
    min_margin_percent: 10,
    quote_expiry_hours: 48,
    assumptions_text: 'Net-30 terms. Dock-to-dock standard transit.',
    email_template: '',
  });
  const [agencyForm, setAgencyForm] = useState({
    company_name: 'SMEC Freight Brokerage',
    admin_email: 'admin@smecfreight.com',
    admin_name: 'Alex Vance',
    retention_days: 365,
  });
  const [users, setUsers] = useState([]);
  const [activeRole, setActiveRole] = useState('ADMIN');
  const [inviteForm, setInviteForm] = useState({ email: '', name: '', role: 'BROKER' });

  // Stage 2: Midday Exceptions, Drafts & Retry
  const [followUpHours, setFollowUpHours] = useState(24);
  const [exceptions, setExceptions] = useState({ follow_up_reminders: [], broker_escalations: [], load_exceptions: [] });
  const [draftForm, setDraftForm] = useState({
    draft_type: 'FOLLOW_UP',
    recipient_email: '',
    subject: 'Follow-up on your freight quote',
    body: 'Hello,\n\nChecking in on the freight quote we sent. Please let us know if you are ready to book.\n\nThank you,',
    rfq_id: '',
  });
  const [savedDraftId, setSavedDraftId] = useState(null);

  // Stage 3: Afternoon Carrier Offers & Invoice Reconciliation
  const [loads, setLoads] = useState([]);
  const [carriers, setCarriers] = useState([]);
  const [selectedLoadId, setSelectedLoadId] = useState('');
  const [offers, setOffers] = useState([
    { carrier_id: '', carrier_name: 'Heartland Express', quoted_rate: 1850, available_date: new Date().toISOString().slice(0, 10) },
    { carrier_id: '', carrier_name: 'Sunbelt Freight', quoted_rate: 1950, available_date: new Date().toISOString().slice(0, 10) },
  ]);
  const [comparedOffers, setComparedOffers] = useState([]);
  const [invoiceForm, setInvoiceForm] = useState({ invoice_number: 'INV-1001', invoice_amount: '1950' });
  const [reconResult, setReconResult] = useState(null);

  // Stage 4: End of Day Analytics & Exports
  const [winLoss, setWinLoss] = useState([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ratesRes, rulesRes, usersRes, excRes, loadsRes, carriersRes, winLossRes] = await Promise.all([
        getRatesHistory().catch(() => []),
        getCustomerRules().catch(() => []),
        listAgencyUsers().catch(() => []),
        getExceptions(followUpHours).catch(() => ({ follow_up_reminders: [], broker_escalations: [], load_exceptions: [] })),
        listLoads('All').catch(() => []),
        listCarriers().catch(() => []),
        getLaneWinLossAnalytics().catch(() => []),
      ]);
      setRates(Array.isArray(ratesRes) ? ratesRes : ratesRes?.items || ratesRes?.rates || []);
      setCustomerRules(Array.isArray(rulesRes) ? rulesRes : rulesRes?.items || rulesRes?.rules || []);
      setUsers(Array.isArray(usersRes) ? usersRes : usersRes?.items || usersRes?.users || []);
      setExceptions(excRes || { follow_up_reminders: [], broker_escalations: [], load_exceptions: [] });
      const loadRows = Array.isArray(loadsRes) ? loadsRes : loadsRes?.items || loadsRes?.loads || [];
      setLoads(loadRows);
      if (!selectedLoadId && loadRows[0]?.id) setSelectedLoadId(loadRows[0].id);
      setCarriers(Array.isArray(carriersRes) ? carriersRes : carriersRes?.items || carriersRes?.carriers || []);
      setWinLoss(Array.isArray(winLossRes) ? winLossRes : winLossRes?.lanes || winLossRes?.items || []);
    } finally {
      setLoading(false);
    }
  }, [followUpHours, selectedLoadId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const clearBanner = () => { setError(''); setNotice(''); };

  const handleDownloadSampleCsv = () => {
    const sample = [
      'origin_zip,destination_zip,equipment_type,carrier_cost,customer_rate,effective_date',
      '90001,60601,DRY_VAN,2850,3350,2026-12-22',
      '77001,85001,TANKER,2400,2850,2026-12-22',
      '75201,30301,REEFER,1950,2350,2026-12-22',
    ].join('\n');
    downloadBlob(new Blob([sample], { type: 'text/csv;charset=utf-8;' }), 'sample-lane-rates.csv');
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearBanner();
    setCsvFileName(file.name);
    try {
      const res = await importRatesCsv(file);
      setNotice(`Imported ${res?.imported_count ?? res?.count ?? 'CSV'} lane rates from ${file.name}.`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'CSV upload failed. Verify columns match origin_zip,destination_zip,equipment_type,carrier_cost,customer_rate,effective_date.');
    }
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    clearBanner();
    try {
      await saveCustomerRule(ruleForm);
      setNotice(`Saved pricing & margin guardrail for ${ruleForm.customer_email}.`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Could not save customer rule.');
    }
  };

  const handleAgencySetup = async (e) => {
    e.preventDefault();
    clearBanner();
    try {
      await setupAgency({ ...agencyForm, retention_days: Number(agencyForm.retention_days) });
      setNotice(`Agency "${agencyForm.company_name}" configured.`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Agency setup failed.');
    }
  };

  const handleInviteUser = async (e) => {
    e.preventDefault();
    clearBanner();
    try {
      await inviteAgencyUser(inviteForm, activeRole);
      setNotice(`Invited ${inviteForm.email} (${inviteForm.role}).`);
      setInviteForm({ email: '', name: '', role: 'BROKER' });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Invite failed (requires X-User-Role: ADMIN).');
    }
  };

  const handleUpdateRetention = async () => {
    clearBanner();
    try {
      await updateAgencyRetention(agencyForm.retention_days, activeRole);
      setNotice(`Retention updated to ${agencyForm.retention_days} days.`);
    } catch (err) {
      setError(err.message || 'Retention update failed (requires ADMIN).');
    }
  };

  const handleSaveDraft = async (e) => {
    e.preventDefault();
    clearBanner();
    try {
      const payload = { ...draftForm, rfq_id: draftForm.rfq_id || undefined };
      const res = await createCommDraft(payload);
      const id = res?.id || res?.draft_id;
      setSavedDraftId(id || null);
      setNotice(`Draft saved (ID: ${id || 'ready'}). Review and click "Approve & Send via SMTP" to deliver.`);
    } catch (err) {
      setError(err.message || 'Could not save communication draft.');
    }
  };

  const handleApproveSend = async () => {
    if (!savedDraftId) return;
    clearBanner();
    try {
      await approveSendCommDraft(savedDraftId);
      setNotice(`Email approved and sent via SMTP to ${draftForm.recipient_email}.`);
      setSavedDraftId(null);
      await loadAll();
    } catch (err) {
      setError(err.message || 'SMTP send failed.');
    }
  };

  const handleRetryFailed = async () => {
    clearBanner();
    try {
      const res = await retryFailedQuotations();
      setNotice(`Retried failed approved quotes: ${res?.retried ?? res?.sent ?? 0} processed.`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Could not retry failed quotations.');
    }
  };

  const handleCompareOffers = async () => {
    if (!selectedLoadId) {
      setError('Select a Load first to compare carrier offers.');
      return;
    }
    clearBanner();
    try {
      const payload = offers.map((o) => ({
        carrier_id: o.carrier_id || undefined,
        carrier_name: o.carrier_name,
        quoted_rate: Number(o.quoted_rate),
        available_date: o.available_date,
      }));
      const res = await compareCarrierOffers(selectedLoadId, payload);
      setComparedOffers(Array.isArray(res) ? res : res?.offers || res?.items || []);
      setNotice('Carrier offers sorted by FMCSA verification & margin.');
    } catch (err) {
      setError(err.message || 'Carrier offer comparison failed.');
    }
  };

  const handleReconcile = async (e) => {
    e.preventDefault();
    if (!selectedLoadId) {
      setError('Select a Load first to reconcile carrier invoice.');
      return;
    }
    clearBanner();
    try {
      const res = await reconcileLoadInvoice(selectedLoadId, {
        invoice_number: invoiceForm.invoice_number,
        invoice_amount: Number(invoiceForm.invoice_amount),
      });
      setReconResult(res);
      setNotice(`Invoice reconciliation: ${res?.status || 'Completed'}`);
    } catch (err) {
      setError(err.message || 'Invoice reconciliation failed.');
    }
  };

  const handleExportBlob = async (type) => {
    clearBanner();
    try {
      const blob = type === 'quotes' ? await exportQuotesCsvBlob() : await exportLoadsCsvBlob();
      downloadBlob(blob, `${type}.csv`);
      setNotice(`Downloaded ${type}.csv`);
    } catch (err) {
      setError(err.message || `Could not export ${type}.csv`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-900 p-6 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-300">
              End-to-End Brokerage Operations · 17 Connected APIs
            </p>
            <h1 className="mt-1 text-2xl font-extrabold">Daily Brokerage Operations &amp; CSV Workspace</h1>
            <p className="mt-1 text-xs text-slate-300">
              Follow the daily workflow from Morning CSV Rate Imports &amp; Rules to Midday Exceptions, Afternoon Carrier Booking, and End-of-Day Accounting.
            </p>
          </div>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh All
          </button>
        </div>

        {/* 4-Stage Navigation Tabs */}
        <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {STAGES.map(({ id, label, Icon }) => {
            const active = stage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => { setStage(id); clearBanner(); }}
                className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-left text-xs font-bold transition ${
                  active
                    ? 'bg-white text-slate-900 shadow-lg'
                    : 'bg-white/10 text-white/85 hover:bg-white/20'
                }`}
              >
                <Icon size={16} className={active ? 'text-blue-700' : 'text-cyan-300'} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          <AlertCircle size={17} className="shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-900">
          <CheckCircle2 size={17} className="shrink-0 text-emerald-600" /> {notice}
        </div>
      )}

      {/* STAGE 1: MORNING SETUP & CSV RATES */}
      {stage === 'morning' && (
        <div className="space-y-6">
          {/* CSV Upload Dropzone + History */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <FileSpreadsheet size={20} className="text-blue-600" /> Import Historical Lane Rates CSV
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Upload your brokerage&apos;s past lane rates (`origin_zip, destination_zip, equipment_type, carrier_cost, customer_rate, effective_date`).
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download size={14} /> Sample CSV Template
              </button>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 p-7 text-center transition hover:border-blue-500 hover:bg-blue-50">
              <Upload size={28} className="text-blue-600" />
              <p className="mt-2 text-sm font-bold text-slate-900">
                {csvFileName ? `Selected: ${csvFileName} — click to upload another CSV` : 'Click to upload your brokerage .CSV rate sheet'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                POST /api/v1/rates/import-csv · Validated and stored immediately for quoting
              </p>
              <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
            </label>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Imported Rate History ({rates.length} rows)
              </h3>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="p-3">Origin ZIP</th>
                      <th className="p-3">Destination ZIP</th>
                      <th className="p-3">Equipment</th>
                      <th className="p-3">Carrier Cost</th>
                      <th className="p-3">Customer Rate</th>
                      <th className="p-3">Est. Margin</th>
                      <th className="p-3">Effective</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rates.slice(0, 12).map((r, i) => {
                      const cCost = Number(r.carrier_cost || 0);
                      const cRate = Number(r.customer_rate || 0);
                      const margin = cRate - cCost;
                      return (
                        <tr key={r.id || i} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-semibold">{r.origin_zip}</td>
                          <td className="p-3 font-mono font-semibold">{r.destination_zip}</td>
                          <td className="p-3">{r.equipment_type}</td>
                          <td className="p-3">${cCost.toLocaleString()}</td>
                          <td className="p-3 font-bold text-blue-700">${cRate.toLocaleString()}</td>
                          <td className="p-3 font-bold text-emerald-700">${margin.toLocaleString()}</td>
                          <td className="p-3 text-slate-500">{r.effective_date || '—'}</td>
                        </tr>
                      );
                    })}
                    {!rates.length && (
                      <tr><td colSpan="7" className="p-6 text-center text-slate-500">No historical lane rates imported yet. Upload a CSV above.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Customer Rules & Agency Setup */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <ShieldCheck size={18} className="text-rose-600" /> VIP Customer Margin Guardrail &amp; Rules
              </h2>
              <form onSubmit={handleSaveRule} className="space-y-3 text-xs">
                <input
                  required
                  type="email"
                  placeholder="Customer Email (e.g. logistics@pacificseafood.com)"
                  value={ruleForm.customer_email}
                  onChange={(e) => setRuleForm({ ...ruleForm, customer_email: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    Min Margin (%)
                    <input
                      type="number"
                      step="0.5"
                      value={ruleForm.min_margin_percent}
                      onChange={(e) => setRuleForm({ ...ruleForm, min_margin_percent: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </label>
                  <label>
                    Quote Expiry (Hours)
                    <input
                      type="number"
                      value={ruleForm.quote_expiry_hours}
                      onChange={(e) => setRuleForm({ ...ruleForm, quote_expiry_hours: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                    />
                  </label>
                </div>
                <input
                  placeholder="Assumptions / Terms (e.g. Net-30)"
                  value={ruleForm.assumptions_text}
                  onChange={(e) => setRuleForm({ ...ruleForm, assumptions_text: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Custom Email Template (optional)"
                  value={ruleForm.email_template}
                  onChange={(e) => setRuleForm({ ...ruleForm, email_template: e.target.value })}
                  className="w-full rounded-lg border p-2.5 text-sm"
                />
                <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800">
                  Save Customer Rule
                </button>
              </form>
              {customerRules.length > 0 && (
                <div className="space-y-1.5 border-t pt-3 text-xs">
                  {customerRules.map((cr, i) => (
                    <div key={cr.id || i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="font-semibold text-slate-900">{cr.customer_email}</span>
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-800">
                        Min {cr.min_margin_percent}% · Exp {cr.quote_expiry_hours}h
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Building2 size={18} className="text-blue-600" /> Agency Setup, Roles &amp; Retention
                </h2>
                <select
                  aria-label="Acting User Role"
                  value={activeRole}
                  onChange={(e) => setActiveRole(e.target.value)}
                  className="rounded-lg border bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700"
                >
                  <option value="ADMIN">Role: ADMIN</option>
                  <option value="BROKER">Role: BROKER</option>
                  <option value="VIEWER">Role: VIEWER</option>
                </select>
              </div>
              <form onSubmit={handleAgencySetup} className="grid gap-2.5 text-xs sm:grid-cols-2">
                <input value={agencyForm.company_name} onChange={(e) => setAgencyForm({ ...agencyForm, company_name: e.target.value })} placeholder="Company Name" className="rounded-lg border px-3 py-2 text-sm" />
                <input value={agencyForm.admin_name} onChange={(e) => setAgencyForm({ ...agencyForm, admin_name: e.target.value })} placeholder="Admin Name" className="rounded-lg border px-3 py-2 text-sm" />
                <input type="email" value={agencyForm.admin_email} onChange={(e) => setAgencyForm({ ...agencyForm, admin_email: e.target.value })} placeholder="Admin Email" className="rounded-lg border px-3 py-2 text-sm sm:col-span-2" />
                <button type="submit" className="sm:col-span-2 rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800">
                  Save Agency Onboarding
                </button>
              </form>

              <div className="flex items-center gap-2 border-t pt-3 text-xs">
                <Lock size={15} className="text-slate-500" />
                <span>Retention (Days):</span>
                <input type="number" min="1" max="3650" value={agencyForm.retention_days} onChange={(e) => setAgencyForm({ ...agencyForm, retention_days: e.target.value })} className="w-24 rounded-lg border px-2.5 py-1.5" />
                <button type="button" onClick={handleUpdateRetention} className="rounded-lg border bg-white px-3 py-1.5 font-semibold hover:bg-slate-50">
                  Update Retention
                </button>
              </div>

              <form onSubmit={handleInviteUser} className="grid gap-2 border-t pt-3 text-xs sm:grid-cols-4">
                <input required placeholder="Name" value={inviteForm.name} onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })} className="rounded-lg border px-2.5 py-1.5" />
                <input required type="email" placeholder="Email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} className="rounded-lg border px-2.5 py-1.5" />
                <select value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })} className="rounded-lg border px-2 py-1.5">
                  <option value="ADMIN">ADMIN</option>
                  <option value="BROKER">BROKER</option>
                  <option value="VIEWER">VIEWER</option>
                </select>
                <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white">
                  <Users size={13} /> Add User
                </button>
              </form>
              {users.length > 0 && (
                <div className="space-y-1 text-xs">
                  {users.map((u, i) => (
                    <div key={u.id || u.email || i} className="flex justify-between rounded bg-slate-50 px-3 py-1.5">
                      <span>{u.name} ({u.email})</span>
                      <span className="font-bold text-blue-700">{u.role}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* STAGE 2: MIDDAY EXCEPTIONS & APPROVAL-FIRST EMAILS */}
      {stage === 'midday' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-bold text-slate-700">Follow-up Window (Hours):</span>
              <input type="number" value={followUpHours} onChange={(e) => setFollowUpHours(Number(e.target.value))} className="w-20 rounded-lg border px-2.5 py-1.5" />
            </div>
            <button type="button" onClick={handleRetryFailed} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700">
              <RefreshCw size={14} /> Retry Failed Quote Emails
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-slate-900">
                <Clock size={17} className="text-amber-600" /> Unanswered Quotes ({(exceptions.follow_up_reminders || []).length})
              </h2>
              <div className="mt-3 space-y-2 text-xs">
                {(exceptions.follow_up_reminders || []).map((item, i) => (
                  <div key={item.rfq_id || i} className="rounded-xl border bg-amber-50/40 p-3 space-y-2">
                    <p className="font-semibold text-slate-900">{item.customer_email || item.rfq_id}</p>
                    <button
                      type="button"
                      onClick={() => setDraftForm({
                        draft_type: 'FOLLOW_UP',
                        recipient_email: item.customer_email || '',
                        subject: `Follow-up: Quote for ${item.lane || 'your shipment'}`,
                        body: 'Hello,\n\nFollowing up on the freight quote we sent. Please reply if you would like us to lock in capacity.\n\nThank you,',
                        rfq_id: item.rfq_id || '',
                      })}
                      className="rounded bg-blue-700 px-2.5 py-1 font-semibold text-white"
                    >
                      Load into Email Draft
                    </button>
                  </div>
                ))}
                {!(exceptions.follow_up_reminders || []).length && <p className="text-slate-500">No unanswered quotes older than {followUpHours}h.</p>}
              </div>
            </section>

            <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-slate-900">
                <AlertTriangle size={17} className="text-rose-600" /> Broker Escalations ({(exceptions.broker_escalations || []).length})
              </h2>
              <div className="mt-3 space-y-2 text-xs">
                {(exceptions.broker_escalations || []).map((item, i) => (
                  <div key={item.rfq_id || i} className="rounded-xl border bg-rose-50/40 p-3">
                    <p className="font-semibold text-slate-900">{item.rfq_id || item.customer_email}</p>
                    <p className="text-rose-700">{item.reason || 'Requires manual broker review'}</p>
                  </div>
                ))}
                {!(exceptions.broker_escalations || []).length && <p className="text-slate-500">No broker escalations.</p>}
              </div>
            </section>

            <section className="rounded-2xl border border-purple-200 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-slate-900">
                <FileWarning size={17} className="text-purple-600" /> Load POD Exceptions ({(exceptions.load_exceptions || []).length})
              </h2>
              <div className="mt-3 space-y-2 text-xs">
                {(exceptions.load_exceptions || []).map((item, i) => (
                  <div key={item.load_id || i} className="rounded-xl border bg-purple-50/40 p-3">
                    <p className="font-semibold text-slate-900">{item.load_id || 'Load'}</p>
                    <p className="text-purple-800">{item.reason || 'POD weight mismatch'}</p>
                  </div>
                ))}
                {!(exceptions.load_exceptions || []).length && <p className="text-slate-500">No POD weight mismatch exceptions.</p>}
              </div>
            </section>
          </div>

          {/* Approval-First Communication Draft & Send */}
          <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Mail size={18} className="text-blue-600" /> Approval-First Email Draft &amp; SMTP Send
            </h2>
            <form onSubmit={handleSaveDraft} className="grid gap-3 text-xs sm:grid-cols-2">
              <select value={draftForm.draft_type} onChange={(e) => setDraftForm({ ...draftForm, draft_type: e.target.value })} className="rounded-lg border px-3 py-2 text-sm">
                <option value="FOLLOW_UP">FOLLOW_UP</option>
                <option value="CUSTOMER_STATUS">CUSTOMER_STATUS</option>
                <option value="CARRIER_OUTREACH">CARRIER_OUTREACH</option>
                <option value="ESCALATION">ESCALATION</option>
              </select>
              <input required type="email" placeholder="Recipient Email" value={draftForm.recipient_email} onChange={(e) => setDraftForm({ ...draftForm, recipient_email: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Subject" value={draftForm.subject} onChange={(e) => setDraftForm({ ...draftForm, subject: e.target.value })} className="rounded-lg border px-3 py-2 text-sm sm:col-span-2" />
              <textarea required rows={3} value={draftForm.body} onChange={(e) => setDraftForm({ ...draftForm, body: e.target.value })} className="rounded-lg border p-3 text-sm sm:col-span-2" />
              <div className="flex flex-wrap gap-3 sm:col-span-2">
                <button type="submit" className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-800 hover:bg-slate-50">
                  1. Save Email Draft
                </button>
                <button
                  type="button"
                  disabled={!savedDraftId}
                  onClick={handleApproveSend}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                >
                  <Send size={14} /> 2. Approve &amp; Send via SMTP
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* STAGE 3: AFTERNOON CARRIER OFFERS & INVOICE RECONCILIATION */}
      {stage === 'afternoon' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-white p-5 shadow-sm text-sm">
            <span className="font-bold text-slate-800">Active Load:</span>
            <select value={selectedLoadId} onChange={(e) => setSelectedLoadId(e.target.value)} className="flex-1 max-w-md rounded-lg border px-3 py-2">
              <option value="">Select a backend Load…</option>
              {loads.map((l) => (
                <option key={l.id} value={l.id}>
                  {String(l.id).slice(0, 8)}… · {l.customer_company || l.customer_name || 'Customer'} ({l.status})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Carrier Offer Comparison */}
            <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">Compare Carrier Offers Side-by-Side</h2>
                <button
                  type="button"
                  onClick={() => setOffers((prev) => [...prev, { carrier_id: '', carrier_name: '', quoted_rate: 2000, available_date: new Date().toISOString().slice(0, 10) }])}
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                >
                  <Plus size={13} /> Add Offer
                </button>
              </div>
              <div className="space-y-2 text-xs">
                {offers.map((o, idx) => (
                  <div key={idx} className="grid grid-cols-3 gap-2">
                    <select
                      value={o.carrier_id}
                      onChange={(e) => {
                        const c = carriers.find((x) => x.id === e.target.value);
                        setOffers((prev) => prev.map((row, i) => (i === idx ? { ...row, carrier_id: e.target.value, carrier_name: c?.name || row.carrier_name } : row)));
                      }}
                      className="rounded-lg border px-2 py-2"
                    >
                      <option value="">Custom / Select Carrier</option>
                      {carriers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.verification_status})</option>)}
                    </select>
                    <input
                      placeholder="Carrier Name"
                      value={o.carrier_name}
                      onChange={(e) => setOffers((prev) => prev.map((row, i) => (i === idx ? { ...row, carrier_name: e.target.value } : row)))}
                      className="rounded-lg border px-2.5 py-2"
                    />
                    <input
                      type="number"
                      placeholder="Quoted Rate ($)"
                      value={o.quoted_rate}
                      onChange={(e) => setOffers((prev) => prev.map((row, i) => (i === idx ? { ...row, quoted_rate: e.target.value } : row)))}
                      className="rounded-lg border px-2.5 py-2"
                    />
                  </div>
                ))}
              </div>
              <button type="button" onClick={handleCompareOffers} className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                Compare &amp; Sort by FMCSA + Margin
              </button>
              {comparedOffers.length > 0 && (
                <div className="space-y-1.5 border-t pt-3 text-xs">
                  {comparedOffers.map((c, i) => (
                    <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="font-semibold">{c.carrier_name} ({c.verification_status || 'UNVERIFIED'})</span>
                      <span className="font-bold text-emerald-700">${c.quoted_rate} {c.estimated_margin != null ? `· Margin $${c.estimated_margin}` : ''}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Invoice Reconciliation */}
            <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-900">Invoice vs. Rate Con Reconciliation</h2>
              <p className="text-xs text-slate-500">Flags `VARIANCE_FLAGGED` if carrier invoice differs from agreed Rate Confirmation.</p>
              <form onSubmit={handleReconcile} className="space-y-3 text-xs">
                <input required placeholder="Carrier Invoice Number" value={invoiceForm.invoice_number} onChange={(e) => setInvoiceForm({ ...invoiceForm, invoice_number: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
                <input required type="number" step="0.01" placeholder="Invoice Amount ($)" value={invoiceForm.invoice_amount} onChange={(e) => setInvoiceForm({ ...invoiceForm, invoice_amount: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-sm" />
                <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800">
                  Reconcile Carrier Invoice
                </button>
              </form>
              {reconResult && (
                <div className={`rounded-xl border p-4 text-xs font-semibold ${reconResult.status === 'MATCHED' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'}`}>
                  Status: {reconResult.status} · Variance: ${reconResult.variance ?? 0}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* STAGE 4: END OF DAY WIN-LOSS & CSV EXPORTS */}
      {stage === 'eod' && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-center justify-between rounded-2xl border bg-white p-6 shadow-sm">
              <div>
                <h2 className="font-bold text-slate-900">Export All Quotations</h2>
                <p className="text-xs text-slate-500">GET /api/v1/export/quotes.csv for accounting &amp; QuickBooks</p>
              </div>
              <button type="button" onClick={() => handleExportBlob('quotes')} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                <Download size={14} /> quotes.csv
              </button>
            </div>
            <div className="flex items-center justify-between rounded-2xl border bg-white p-6 shadow-sm">
              <div>
                <h2 className="font-bold text-slate-900">Export All Loads</h2>
                <p className="text-xs text-slate-500">GET /api/v1/export/loads.csv with rates, status &amp; POD flags</p>
              </div>
              <button type="button" onClick={() => handleExportBlob('loads')} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
                <Download size={14} /> loads.csv
              </button>
            </div>
          </div>

          <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <BarChart3 size={18} className="text-blue-600" /> Lane Win-Loss Analytics (`GET /api/v1/analytics/lane-win-loss`)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="p-3">Lane</th>
                    <th className="p-3">Sent</th>
                    <th className="p-3">Accepted</th>
                    <th className="p-3">Declined</th>
                    <th className="p-3">Win Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {winLoss.map((row, i) => (
                    <tr key={row.lane || i}>
                      <td className="p-3 font-semibold text-slate-900">{row.lane}</td>
                      <td className="p-3">{row.sent ?? row.total ?? 0}</td>
                      <td className="p-3 font-bold text-emerald-700">{row.accepted ?? 0}</td>
                      <td className="p-3 text-rose-700">{row.declined ?? 0}</td>
                      <td className="p-3 font-bold text-blue-700">{row.win_rate_percent ?? 0}%</td>
                    </tr>
                  ))}
                  {!winLoss.length && (
                    <tr><td colSpan="5" className="p-6 text-center text-slate-500">No lane win-loss data returned yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
