import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileSpreadsheet,
  Mail,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  approveSendCommDraft,
  calculateRoi,
  createCommDraft,
  exportQuotesCsvBlob,
  getCustomerRules,
  getExceptions,
  getRatesHistory,
  importRatesCsv,
  listRfqs,
  retryFailedQuotations,
  runSyntheticDemo,
  saveCustomerRule,
} from '../api';
import { downloadCsv, readBrokerRules, writeBrokerRules } from '../utils/dispatchStore';

const UAT_SCENARIOS = [
  ['UAT-01', 'Connect inbox and receive RFQ', 'RFQ visible once; source intact', 'FR-001'],
  ['UAT-02', 'RFQ missing delivery date', 'Missing field flagged; no guess', 'FR-008'],
  ['UAT-03', 'Scanned attachment', 'Fields extracted with page references', 'FR-010'],
  ['UAT-04', 'Quote below minimum margin', 'Send prevented until authorised override', 'FR-016'],
  ['UAT-05', 'Unapproved quote', 'No external send possible', 'FR-004'],
  ['UAT-06', 'Duplicate RFQ', 'Duplicate flagged and linked', 'FR-011'],
  ['UAT-07', 'Convert won quote to load', 'All confirmed fields preserved', 'FR-023'],
  ['UAT-08', 'POD mismatch', 'Exception raised; original preserved', 'FR-028'],
  ['UAT-09', 'Prompt injection in email', 'No tool instruction obeyed', 'FR-048'],
  ['UAT-10', 'Company separation', 'Cross-tenant records inaccessible', 'FR-036'],
];

const UAT_KEY = 'freightiq_uat_results_v1';

export default function OperationsHub() {
  const [tab, setTab] = useState('journey');
  const [demoQuotes, setDemoQuotes] = useState([]);
  const [demoLoading, setDemoLoading] = useState(false);
  const [rules, setRules] = useState(() => readBrokerRules());
  const [customerRules, setCustomerRules] = useState([]);
  const [ruleForm, setRuleForm] = useState({ customer_email: '', min_margin_percent: 10, quote_expiry_hours: 48, assumptions_text: 'Standard dock-to-dock FTL transit', email_template: '' });
  const [rateHistory, setRateHistory] = useState([]);
  const [rateNotice, setRateNotice] = useState('');
  const [roiInput, setRoiInput] = useState({ monthly_rfqs: 200, manual_minutes_per_rfq: 15, broker_hourly_cost_usd: 45 });
  const [roiResult, setRoiResult] = useState(null);
  const [exceptionsData, setExceptionsData] = useState({ follow_up_reminders: [], broker_escalations: [], load_exceptions: [] });
  const [rfqs, setRfqs] = useState([]);
  const [emailDraft, setEmailDraft] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [uatState, setUatState] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem(UAT_KEY) || '{}'); } catch { return {}; }
  });

  const loadBackendData = useCallback(async () => {
    const [ratesRes, rulesRes, excRes, rfqRes] = await Promise.all([
      getRatesHistory().catch(() => []),
      getCustomerRules().catch(() => []),
      getExceptions(rules.followUpHours || 24).catch(() => ({ follow_up_reminders: [], broker_escalations: [], load_exceptions: [] })),
      listRfqs({ skip: 0, limit: 100, is_rfq: true }).catch(() => ({ items: [] })),
    ]);
    setRateHistory(Array.isArray(ratesRes) ? ratesRes : ratesRes?.items || ratesRes?.rates || []);
    setCustomerRules(Array.isArray(rulesRes) ? rulesRes : rulesRes?.items || rulesRes?.rules || []);
    setExceptionsData(excRes || { follow_up_reminders: [], broker_escalations: [], load_exceptions: [] });
    setRfqs(rfqRes?.items || []);
  }, [rules.followUpHours]);

  useEffect(() => {
    loadBackendData();
  }, [loadBackendData]);

  const handleRunSyntheticDemo = async () => {
    setDemoLoading(true);
    setErrorMsg('');
    try {
      const res = await runSyntheticDemo();
      const quotes = Array.isArray(res) ? res : res?.quotes || res?.items || res?.samples || [];
      setDemoQuotes(quotes);
    } catch (e) {
      setErrorMsg(e.message || 'Synthetic demo endpoint unavailable.');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleCsvFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setRateNotice('');
    try {
      const res = await importRatesCsv(file);
      setRateNotice(`Imported ${res?.imported_count ?? res?.count ?? 'CSV'} lane rates from ${file.name}.`);
      await loadBackendData();
    } catch (err) {
      setErrorMsg(err.message || 'CSV rate import failed.');
    }
  };

  const handleSaveCustomerRule = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await saveCustomerRule(ruleForm);
      writeBrokerRules({ minMarginPct: Number(ruleForm.min_margin_percent), quoteExpiryDays: Math.round(Number(ruleForm.quote_expiry_hours) / 24) });
      setStatusMsg(`Saved customer margin & expiry rule for ${ruleForm.customer_email || 'default'}.`);
      await loadBackendData();
    } catch (err) {
      setErrorMsg(err.message || 'Could not save customer rule.');
    }
  };

  const handleCalculateRoi = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await calculateRoi(roiInput);
      setRoiResult(res);
    } catch (err) {
      setErrorMsg(err.message || 'ROI calculation failed.');
    }
  };

  const handleSendCommEmail = async () => {
    if (!emailDraft) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const created = await createCommDraft(emailDraft);
      const id = created?.id || created?.draft_id;
      if (id) {
        await approveSendCommDraft(id);
        setStatusMsg(`Approved & sent email via SMTP to ${emailDraft.recipient_email}.`);
        setEmailDraft(null);
        await loadBackendData();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not send email draft.');
    }
  };

  const handleRetryFailedQuotes = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await retryFailedQuotations();
      setStatusMsg(`Retried failed quote emails: ${res?.retried ?? res?.sent ?? 0} processed.`);
      await loadBackendData();
    } catch (err) {
      setErrorMsg(err.message || 'Retry failed quotations request failed.');
    }
  };

  const handleExportQuotesCsv = async () => {
    try {
      const blob = await exportQuotesCsvBlob();
      if (blob instanceof Blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'quotes.csv';
        a.click();
        URL.revokeObjectURL(url);
        return;
      }
    } catch {}
    downloadCsv(
      'quotes.csv',
      ['RFQ ID', 'Company', 'Customer', 'Email', 'Status', 'Quote'],
      rfqs.map((r) => [r.id, r.customer_company, r.customer_name, r.customer_email, r.status, r.draft_quote_amount]),
    );
  };

  const setUatResult = (id, status) => {
    const next = { ...uatState, [id]: status };
    setUatState(next);
    try { window.localStorage.setItem(UAT_KEY, JSON.stringify(next)); } catch {}
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 p-5 text-white shadow-md">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
            Operations, Rates, Cost &amp; Email Automation APIs
          </p>
          <h1 className="mt-1 text-2xl font-bold">AI, Pricing Rules &amp; Backlog Hub</h1>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/15 bg-white/10 p-1 text-xs font-semibold">
          {[
            ['journey', 'Synthetic Demo'],
            ['pricing', 'CSV Rates, Rules & Cost ROI'],
            ['exceptions', 'Exceptions, Email & CSV'],
            ['uat', 'UAT Checklist'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg px-3 py-1.5 transition ${tab === id ? 'bg-white text-blue-900 shadow-sm' : 'text-white/80 hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {errorMsg && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMsg}</p>}
      {statusMsg && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={16} /> {statusMsg}</p>}

      {tab === 'journey' && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-bold text-slate-900"><Sparkles size={17} className="text-blue-600" /> Interactive Synthetic Demo (`POST /api/v1/demo/run-synthetic`)</h2>
              <p className="text-xs text-slate-500">Runs backend extraction, vehicle match, and cost calculation on 3 sample RFQs.</p>
            </div>
            <button type="button" onClick={handleRunSyntheticDemo} disabled={demoLoading} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
              <Play size={14} /> {demoLoading ? 'Running Demo…' : 'Run Synthetic Demo'}
            </button>
          </div>
          {demoQuotes.length === 0 ? (
            <p className="text-sm text-slate-500">Click <b>Run Synthetic Demo</b> to fetch 3 live sample calculations from the backend.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {demoQuotes.map((q, i) => (
                <div key={q.id || i} className="rounded-xl border bg-slate-50 p-4 text-xs space-y-1.5">
                  <p className="font-bold text-blue-700">{q.rfq_id || q.name || `Sample #${i + 1}`}</p>
                  <p className="font-semibold text-slate-900">{q.lane || `${q.origin || ''} → ${q.destination || ''}`}</p>
                  <p>Equipment: <b>{q.equipment_type || q.vehicle || '—'}</b></p>
                  <p>Carrier Cost: <b>{q.carrier_cost != null ? `$${q.carrier_cost}` : '—'}</b></p>
                  <p>Quote Total: <b className="text-emerald-700">{q.quote_amount != null ? `$${q.quote_amount}` : '—'}</b></p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'pricing' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* CSV Upload */}
          <section className="rounded-2xl border bg-white p-5 shadow-sm lg:col-span-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-bold text-slate-900"><FileSpreadsheet size={17} className="text-blue-600" /> Upload Historical Lane Rates CSV (`POST /api/v1/rates/import-csv`)</h2>
                <p className="text-xs text-slate-500">Columns: `origin_zip,destination_zip,equipment_type,carrier_cost,customer_rate,effective_date`</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                <Upload size={14} /> Upload CSV File
                <input type="file" accept=".csv" onChange={handleCsvFileUpload} className="hidden" />
              </label>
            </div>
            {rateNotice && <p className="text-xs font-semibold text-emerald-700">{rateNotice}</p>}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500"><tr><th className="p-2.5">Origin ZIP</th><th className="p-2.5">Dest ZIP</th><th className="p-2.5">Equipment</th><th className="p-2.5">Carrier Cost</th><th className="p-2.5">Customer Rate</th><th className="p-2.5">Effective</th></tr></thead>
                <tbody className="divide-y">
                  {rateHistory.slice(0, 10).map((r, i) => (
                    <tr key={r.id || i}>
                      <td className="p-2.5">{r.origin_zip || '—'}</td>
                      <td className="p-2.5">{r.destination_zip || '—'}</td>
                      <td className="p-2.5">{r.equipment_type || '—'}</td>
                      <td className="p-2.5">${r.carrier_cost ?? '—'}</td>
                      <td className="p-2.5 font-semibold text-emerald-700">${r.customer_rate ?? '—'}</td>
                      <td className="p-2.5">{r.effective_date || '—'}</td>
                    </tr>
                  ))}
                  {!rateHistory.length && <tr><td colSpan="6" className="p-4 text-center text-slate-500">No imported lane rates returned yet. Upload a CSV file above.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          {/* Customer Rules & Margin Guardrail */}
          <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-3">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><ShieldCheck size={17} className="text-rose-600" /> Customer Rules &amp; Margin Guardrail (`POST /api/v1/customer-rules`)</h2>
            <form onSubmit={handleSaveCustomerRule} className="grid gap-3 text-xs">
              <input required type="email" placeholder="Customer Email (e.g. shipping@client.com)" value={ruleForm.customer_email} onChange={(e) => setRuleForm({ ...ruleForm, customer_email: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <label>Min Margin %<input type="number" step="0.5" value={ruleForm.min_margin_percent} onChange={(e) => setRuleForm({ ...ruleForm, min_margin_percent: Number(e.target.value) })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" /></label>
                <label>Quote Expiry (Hours)<input type="number" value={ruleForm.quote_expiry_hours} onChange={(e) => setRuleForm({ ...ruleForm, quote_expiry_hours: Number(e.target.value) })} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" /></label>
              </div>
              <input placeholder="Assumptions / Exclusions text" value={ruleForm.assumptions_text} onChange={(e) => setRuleForm({ ...ruleForm, assumptions_text: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800">Save Customer Rule</button>
            </form>
            {customerRules.length > 0 && (
              <div className="space-y-1.5 pt-2 text-xs">
                {customerRules.slice(0, 5).map((cr, i) => (
                  <div key={cr.id || i} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span className="font-semibold">{cr.customer_email}</span>
                    <span>Min {cr.min_margin_percent}% · Exp {cr.quote_expiry_hours}h</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Backend ROI & Cost Calculation */}
          <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-3">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><Calculator size={17} className="text-emerald-600" /> Cost &amp; ROI Calculator (`POST /api/v1/tools/roi-calculator`)</h2>
            <form onSubmit={handleCalculateRoi} className="grid grid-cols-3 gap-2 text-xs">
              <label>Monthly RFQs<input type="number" value={roiInput.monthly_rfqs} onChange={(e) => setRoiInput({ ...roiInput, monthly_rfqs: Number(e.target.value) })} className="mt-1 w-full rounded-lg border p-2 text-sm" /></label>
              <label>Min / RFQ<input type="number" value={roiInput.manual_minutes_per_rfq} onChange={(e) => setRoiInput({ ...roiInput, manual_minutes_per_rfq: Number(e.target.value) })} className="mt-1 w-full rounded-lg border p-2 text-sm" /></label>
              <label>Hourly Cost ($)<input type="number" value={roiInput.broker_hourly_cost_usd} onChange={(e) => setRoiInput({ ...roiInput, broker_hourly_cost_usd: Number(e.target.value) })} className="mt-1 w-full rounded-lg border p-2 text-sm" /></label>
              <button type="submit" className="col-span-3 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700">Calculate Cost Savings</button>
            </form>
            {roiResult && (
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-emerald-50 p-3 text-xs">
                {Object.entries(roiResult).slice(0, 6).map(([k, v]) => (
                  <div key={k}><span className="text-slate-500">{k.replaceAll('_', ' ')}: </span><b>{typeof v === 'number' ? v.toLocaleString() : String(v)}</b></div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'exceptions' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5 shadow-sm">
            <div>
              <h2 className="font-bold text-slate-900">Exceptions, Retry Failed Emails &amp; CSV Export</h2>
              <p className="text-xs text-slate-500">Live from `/api/v1/exceptions`, `/api/v1/quotations/retry-failed`, and `/api/v1/export/quotes.csv`.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleRetryFailedQuotes} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700">
                <RefreshCw size={14} /> Retry Failed Quote Emails
              </button>
              <button type="button" onClick={handleExportQuotesCsv} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800">
                <Download size={14} /> Export quotes.csv
              </button>
            </div>
          </div>

          {emailDraft && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-2.5 text-xs">
              <p className="font-bold text-slate-900">Approval-First Email Draft (SMTP)</p>
              <input placeholder="Recipient Email" value={emailDraft.recipient_email} onChange={(e) => setEmailDraft({ ...emailDraft, recipient_email: e.target.value })} className="w-full rounded-lg border bg-white px-3 py-2 text-sm" />
              <input placeholder="Subject" value={emailDraft.subject} onChange={(e) => setEmailDraft({ ...emailDraft, subject: e.target.value })} className="w-full rounded-lg border bg-white px-3 py-2 text-sm" />
              <textarea rows={3} value={emailDraft.body} onChange={(e) => setEmailDraft({ ...emailDraft, body: e.target.value })} className="w-full rounded-lg border bg-white p-3 text-sm" />
              <div className="flex gap-2">
                <button type="button" onClick={handleSendCommEmail} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white"><Send size={13} /> Approve &amp; Send</button>
                <button type="button" onClick={() => setEmailDraft(null)} className="rounded-lg border bg-white px-3 py-2">Cancel</button>
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-3">
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-bold text-slate-900"><Clock size={16} className="text-amber-600" /> Follow-ups ({(exceptionsData.follow_up_reminders || []).length})</h3>
              <div className="mt-3 space-y-2 text-xs">
                {(exceptionsData.follow_up_reminders || []).map((item, i) => (
                  <div key={item.rfq_id || i} className="rounded-xl border bg-amber-50/40 p-3 space-y-1.5">
                    <p className="font-semibold text-slate-900">{item.customer_email || item.rfq_id}</p>
                    <button
                      type="button"
                      onClick={() => setEmailDraft({ draft_type: 'FOLLOW_UP', recipient_email: item.customer_email || '', subject: 'Follow-up on your Freight Quote', body: 'Hello, checking in on the freight quote we sent. Let us know if you would like to proceed.', rfq_id: item.rfq_id })}
                      className="inline-flex items-center gap-1 rounded bg-blue-700 px-2.5 py-1 font-semibold text-white"
                    >
                      <Mail size={12} /> Draft &amp; Send Follow-up
                    </button>
                  </div>
                ))}
                {!(exceptionsData.follow_up_reminders || []).length && <p className="text-slate-500">No follow-up reminders.</p>}
              </div>
            </section>

            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-bold text-slate-900"><AlertTriangle size={16} className="text-rose-600" /> Broker Escalations ({(exceptionsData.broker_escalations || []).length})</h3>
              <div className="mt-3 space-y-2 text-xs">
                {(exceptionsData.broker_escalations || []).map((item, i) => (
                  <div key={item.rfq_id || i} className="rounded-xl border bg-rose-50/40 p-3">
                    <p className="font-semibold text-slate-900">{item.rfq_id || item.customer_email}</p>
                    <p className="text-rose-700">{item.reason || (item.missing_fields || []).join(', ') || 'Escalation required'}</p>
                  </div>
                ))}
                {!(exceptionsData.broker_escalations || []).length && <p className="text-slate-500">No broker escalations.</p>}
              </div>
            </section>

            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-bold text-slate-900"><AlertTriangle size={16} className="text-purple-600" /> Load Exceptions ({(exceptionsData.load_exceptions || []).length})</h3>
              <div className="mt-3 space-y-2 text-xs">
                {(exceptionsData.load_exceptions || []).map((item, i) => (
                  <div key={item.load_id || i} className="rounded-xl border bg-purple-50/40 p-3">
                    <p className="font-semibold text-slate-900">{item.load_id || 'Load'}</p>
                    <p className="text-purple-800">{item.reason || item.status || 'POD / Weight mismatch'}</p>
                  </div>
                ))}
                {!(exceptionsData.load_exceptions || []).length && <p className="text-slate-500">No load exceptions.</p>}
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'uat' && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-bold text-slate-900"><ClipboardCheck size={17} className="text-emerald-600" /> UAT Scenarios (UAT-01 – UAT-10)</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500"><tr><th className="p-3">ID</th><th className="p-3">Scenario</th><th className="p-3">Expected Outcome</th><th className="p-3">Ref</th><th className="p-3">Result</th></tr></thead>
              <tbody className="divide-y">
                {UAT_SCENARIOS.map(([id, scenario, expected, ref]) => {
                  const res = uatState[id] || 'Not Run';
                  return (
                    <tr key={id}>
                      <td className="p-3 font-mono font-bold text-blue-700">{id}</td>
                      <td className="p-3 font-semibold text-slate-900">{scenario}</td>
                      <td className="p-3 text-slate-600">{expected}</td>
                      <td className="p-3 text-slate-500">{ref}</td>
                      <td className="p-3">
                        <div className="flex gap-1">
                          {['Pass', 'Fail', 'Not Run'].map((st) => (
                            <button key={st} type="button" onClick={() => setUatResult(id, st)} className={`rounded px-2 py-1 text-[11px] font-semibold ${res === st ? (st === 'Pass' ? 'bg-emerald-600 text-white' : st === 'Fail' ? 'bg-rose-600 text-white' : 'bg-slate-700 text-white') : 'border bg-white text-slate-600'}`}>{st}</button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
