import React, { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Cpu,
  FileWarning,
  Globe,
  Link2,
  Mail,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  compareCarrierOffers,
  getLaneWinLossAnalytics,
  listCarriers,
  listLoads,
  reconcileLoadInvoice,
} from '../api';

const INITIAL_TMS_QUEUE = [
  { id: 'SYNC-1042', load: 'LD-9012', tms: 'McLeod LoadMaster', action: 'Push Rate Con', status: 'Synced', time: '2m ago' },
  { id: 'SYNC-1043', load: 'LD-9015', tms: 'Tai TMS', action: 'Create Load', status: 'Failed', time: '11m ago' },
  { id: 'SYNC-1044', load: 'LD-9018', tms: 'McLeod LoadMaster', action: 'Update ETA', status: 'Synced', time: '24m ago' },
];

const CARRIER_OFFERS = [
  { carrier: 'Heartland Express', mc: 'MC-412890', dot: 'DOT-198234', cost: 2850, eta: 'Tomorrow 08:00', verified: true, insurance: 'Active ($1M)', authority: 'Common/Contract' },
  { carrier: 'Sunbelt Freight LLC', mc: 'MC-774120', dot: 'DOT-334910', cost: 2720, eta: 'Tomorrow 14:00', verified: true, insurance: 'Active ($1M)', authority: 'Contract' },
  { carrier: 'QuickHaul Logistics', mc: 'MC-991044', dot: 'DOT-882104', cost: 2650, eta: 'Pending', verified: false, insurance: 'Expiring Soon', authority: 'Needs FMCSA Check' },
];

const RECON_ROWS = [
  { load: 'LD-9012', customer: 'Apex Cold Chain', rateCon: 3200, invoice: 3200, variance: 0, status: 'Matched' },
  { load: 'LD-9015', customer: 'Midwest Steel Co', rateCon: 2450, invoice: 2625, variance: 175, status: 'Detention Variance' },
  { load: 'LD-9018', customer: 'Pacific Produce', rateCon: 4100, invoice: 4100, variance: 0, status: 'Matched' },
];

export default function IntegrationsHub() {
  const [tab, setTab] = useState('connectors');
  const [gmailConnected, setGmailConnected] = useState(true);
  const [outlookConnected, setOutlookConnected] = useState(false);
  const [tmsProvider, setTmsProvider] = useState('McLeod LoadMaster');
  const [tmsQueue, setTmsQueue] = useState(INITIAL_TMS_QUEUE);
  const [dotLookup, setDotLookup] = useState('198234');
  const [fmcsaResult, setFmcsaResult] = useState({ name: 'Heartland Express', status: 'AUTHORIZED', safety: 'Satisfactory', checkedAt: 'Just now' });
  const [followUpAuto, setFollowUpAuto] = useState(true);
  const [podChaseAuto, setPodChaseAuto] = useState(true);
  const [voiceConsent, setVoiceConsent] = useState(false);
  const [negMaxCap, setNegMaxCap] = useState(3100);
  const [langText, setLangText] = useState('Carga lista para recoger mañana a las 08:00 AM en Laredo, TX.');
  const [translated, setTranslated] = useState('Load ready for pickup tomorrow at 08:00 AM in Laredo, TX.');
  const [laneWinLoss, setLaneWinLoss] = useState([]);
  const [loadsList, setLoadsList] = useState([]);
  const [carriersList, setCarriersList] = useState([]);
  const [selectedLoadId, setSelectedLoadId] = useState('');
  const [comparedOffers, setComparedOffers] = useState(null);
  const [invNumber, setInvNumber] = useState('INV-100');
  const [invAmount, setInvAmount] = useState('1950');
  const [reconResult, setReconResult] = useState(null);
  const [apiMsg, setApiMsg] = useState('');

  useEffect(() => {
    getLaneWinLossAnalytics()
      .then((res) => setLaneWinLoss(Array.isArray(res) ? res : res?.lanes || res?.items || []))
      .catch(() => {});
    listLoads('All')
      .then((res) => {
        const rows = Array.isArray(res) ? res : res?.items || res?.loads || [];
        setLoadsList(rows);
        if (rows[0]?.id) setSelectedLoadId(rows[0].id);
      })
      .catch(() => {});
    listCarriers()
      .then((res) => setCarriersList(Array.isArray(res) ? res : res?.items || res?.carriers || []))
      .catch(() => {});
  }, []);

  const handleCompareOffers = async () => {
    if (!selectedLoadId) {
      setApiMsg('Create/select a backend Load first to compare carrier offers.');
      return;
    }
    const payload = (carriersList.length ? carriersList.slice(0, 3) : CARRIER_OFFERS).map((c, idx) => ({
      carrier_id: c.id || `carrier-${idx + 1}`,
      carrier_name: c.name || c.carrier,
      quoted_rate: c.cost || 1950 + idx * 125,
      available_date: new Date().toISOString().slice(0, 10),
    }));
    try {
      const res = await compareCarrierOffers(selectedLoadId, payload);
      setComparedOffers(Array.isArray(res) ? res : res?.offers || res?.items || []);
      setApiMsg('Carrier offers compared via backend.');
    } catch (e) {
      setApiMsg(e.message || 'Offer comparison failed.');
    }
  };

  const handleReconcile = async (e) => {
    e.preventDefault();
    if (!selectedLoadId) {
      setApiMsg('Create/select a backend Load first to reconcile invoice.');
      return;
    }
    try {
      const res = await reconcileLoadInvoice(selectedLoadId, {
        invoice_number: invNumber,
        invoice_amount: Number(invAmount),
      });
      setReconResult(res);
      setApiMsg(`Reconciliation status: ${res?.status || 'Completed'}`);
    } catch (e) {
      setApiMsg(e.message || 'Invoice reconciliation failed.');
    }
  };

  const retrySync = (id) => {
    setTmsQueue((prev) => prev.map((row) => (row.id === id ? { ...row, status: 'Synced', time: 'Just now' } : row)));
  };

  const runFmcsaCheck = () => {
    setFmcsaResult({
      name: `Carrier DOT #${dotLookup || '000000'}`,
      status: dotLookup === '882104' ? 'REVIEW REQUIRED' : 'AUTHORIZED',
      safety: dotLookup === '882104' ? 'Conditional' : 'Satisfactory',
      checkedAt: new Date().toLocaleTimeString(),
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-slate-900 via-cyan-900 to-blue-900 p-5 text-white shadow-md">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
            Next &amp; Later Roadmap UI · FR-055 – FR-072
          </p>
          <h1 className="mt-1 text-2xl font-bold">Integrations, Carrier Checks &amp; AI Studio</h1>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/15 bg-white/10 p-1 text-xs font-semibold">
          {[
            ['connectors', 'Mailboxes & TMS'],
            ['carriers', 'FMCSA & Offers'],
            ['automation', 'Reconciliation & Win-Loss'],
            ['advanced-ai', 'Advanced AI Studio'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg px-3 py-1.5 transition ${tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-white/80 hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {tab === 'connectors' && (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-slate-900"><Mail size={17} className="text-blue-600" /> Gmail Shared Inbox (FR-058)</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${gmailConnected ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                  {gmailConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Restricted OAuth scopes (`gmail.readonly`, `gmail.send`) with token refresh.</p>
              <button type="button" onClick={() => setGmailConnected((v) => !v)} className="mt-4 rounded-lg border px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                {gmailConnected ? 'Disconnect Gmail' : 'Connect Google OAuth'}
              </button>
            </section>

            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-slate-900"><Mail size={17} className="text-indigo-600" /> Outlook Shared Inbox (FR-057)</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${outlookConnected ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {outlookConnected ? 'Connected' : 'Ready to Connect'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Microsoft Graph OAuth shared mailbox permissions &amp; webhook sync.</p>
              <button type="button" onClick={() => setOutlookConnected((v) => !v)} className="mt-4 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                {outlookConnected ? 'Disconnect Outlook' : 'Connect Microsoft 365'}
              </button>
            </section>
          </div>

          <section className="rounded-2xl border bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
              <div>
                <h2 className="flex items-center gap-2 font-bold text-slate-900"><Link2 size={17} className="text-cyan-600" /> TMS API Adapter &amp; Sync Monitor (FR-055, FR-056, FR-067)</h2>
                <p className="text-xs text-slate-500">Idempotent load sync without replacing your existing TMS.</p>
              </div>
              <select value={tmsProvider} onChange={(e) => setTmsProvider(e.target.value)} className="rounded-lg border px-3 py-2 text-xs font-semibold">
                <option>McLeod LoadMaster</option>
                <option>Tai TMS</option>
                <option>Turvo</option>
                <option>Descartes Aljex</option>
              </select>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr><th className="p-3">Sync ID</th><th className="p-3">Load</th><th className="p-3">Adapter</th><th className="p-3">Action</th><th className="p-3">Status</th><th className="p-3">Retry</th></tr>
                </thead>
                <tbody className="divide-y">
                  {tmsQueue.map((row) => (
                    <tr key={row.id}>
                      <td className="p-3 font-mono font-bold text-blue-700">{row.id}</td>
                      <td className="p-3">{row.load}</td>
                      <td className="p-3">{row.tms}</td>
                      <td className="p-3">{row.action}</td>
                      <td className="p-3">
                        <span className={`rounded-full px-2.5 py-0.5 font-semibold ${row.status === 'Synced' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                          {row.status} ({row.time})
                        </span>
                      </td>
                      <td className="p-3">
                        {row.status === 'Failed' && (
                          <button type="button" onClick={() => retrySync(row.id)} className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1 font-semibold text-white">
                            <RefreshCw size={12} /> Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'carriers' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-slate-900"><ShieldCheck size={17} className="text-emerald-600" /> FMCSA Registry Verification (FR-060)</h2>
              <div className="mt-3 flex gap-2">
                <input value={dotLookup} onChange={(e) => setDotLookup(e.target.value)} placeholder="Enter DOT number" className="flex-1 rounded-lg border px-3 py-2 text-sm" />
                <button type="button" onClick={runFmcsaCheck} className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Check DOT</button>
              </div>
              <div className="mt-4 rounded-xl border bg-slate-50 p-3.5 text-xs">
                <p><b>Carrier:</b> {fmcsaResult.name}</p>
                <p className="mt-1"><b>Authority Status:</b> <span className={fmcsaResult.status === 'AUTHORIZED' ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>{fmcsaResult.status}</span></p>
                <p className="mt-1"><b>Safety Rating:</b> {fmcsaResult.safety} · Checked {fmcsaResult.checkedAt}</p>
              </div>
            </section>

            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-slate-900"><TrendingUp size={17} className="text-blue-600" /> Live Rate Provider Benchmark (FR-059)</h2>
              <div className="mt-3 grid grid-cols-3 gap-3 text-center text-xs">
                <div className="rounded-xl bg-blue-50 p-3"><p className="text-slate-500">Spot Low</p><p className="mt-1 text-base font-bold text-slate-900">$2.42/mi</p></div>
                <div className="rounded-xl bg-emerald-50 p-3"><p className="text-slate-500">Market Avg</p><p className="mt-1 text-base font-bold text-emerald-700">$2.78/mi</p></div>
                <div className="rounded-xl bg-violet-50 p-3"><p className="text-slate-500">Spot High</p><p className="mt-1 text-base font-bold text-violet-700">$3.15/mi</p></div>
              </div>
              <p className="mt-3 text-xs text-slate-500">Timestamped market benchmark displayed alongside broker historical rates.</p>
            </section>
          </div>

          <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-slate-900">Carrier Offer Comparison (`POST /api/v1/loads/&#123;load_id&#125;/carrier-offers/compare`)</h2>
              <div className="flex items-center gap-2">
                <select value={selectedLoadId} onChange={(e) => setSelectedLoadId(e.target.value)} className="rounded-lg border px-2.5 py-1.5 text-xs">
                  <option value="">Select Load…</option>
                  {loadsList.map((l) => <option key={l.id} value={l.id}>{String(l.id).slice(0, 8)} · {l.origin_city || 'Load'}</option>)}
                </select>
                <button type="button" onClick={handleCompareOffers} className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white">Compare Offers</button>
              </div>
            </div>
            {apiMsg && <p className="text-xs font-semibold text-blue-700">{apiMsg}</p>}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr><th className="p-3">Carrier</th><th className="p-3">MC / DOT</th><th className="p-3">Offer Rate</th><th className="p-3">ETA / Date</th><th className="p-3">FMCSA / Status</th></tr>
                </thead>
                <tbody className="divide-y">
                  {(comparedOffers || CARRIER_OFFERS).map((c, idx) => (
                    <tr key={c.carrier_id || c.mc || idx}>
                      <td className="p-3 font-semibold text-slate-900">{c.carrier_name || c.carrier}</td>
                      <td className="p-3 font-mono">{c.mc || c.carrier_id || '—'}</td>
                      <td className="p-3 font-bold text-emerald-700">${Number(c.quoted_rate ?? c.cost ?? 0).toLocaleString()}</td>
                      <td className="p-3">{c.available_date || c.eta || '—'}</td>
                      <td className="p-3">
                        <span className={`rounded-full px-2.5 py-0.5 font-semibold ${(c.verification_status === 'VERIFIED' || c.verified) ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {c.verification_status || c.authority || 'UNVERIFIED'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'automation' && (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="font-bold text-slate-900">Automated Follow-up &amp; POD Chasing (FR-061, FR-062)</h2>
              <div className="mt-3 space-y-3 text-xs">
                <label className="flex items-center justify-between rounded-xl border p-3">
                  <span><b>Quote Follow-up Sequence</b> (auto-stops on customer reply/opt-out)</span>
                  <input type="checkbox" checked={followUpAuto} onChange={(e) => setFollowUpAuto(e.target.checked)} />
                </label>
                <label className="flex items-center justify-between rounded-xl border p-3">
                  <span><b>POD Chasing Workflow</b> (sends only to approved carrier contacts)</span>
                  <input type="checkbox" checked={podChaseAuto} onChange={(e) => setPodChaseAuto(e.target.checked)} />
                </label>
              </div>
            </section>

            <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="font-bold text-slate-900">Lane Win-Loss Analytics (`GET /api/v1/analytics/lane-win-loss`)</h2>
              <div className="mt-3 space-y-2 text-xs">
                {(laneWinLoss.length ? laneWinLoss : [
                  { lane: 'Los Angeles, CA → Chicago, IL', win_rate_percent: 68, accepted: 17, declined: 8 },
                  { lane: 'Houston, TX → Phoenix, AZ', win_rate_percent: 54, accepted: 7, declined: 6 },
                ]).map((row, idx) => (
                  <div key={row.lane || idx} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                    <span className="font-medium text-slate-800">{row.lane}</span>
                    <span className="font-bold text-emerald-700">
                      {row.win_rate_percent ?? 0}% Win <span className="font-normal text-slate-500">({row.accepted ?? 0} won / {row.declined ?? 0} lost)</span>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-3">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><FileWarning size={17} className="text-amber-600" /> Invoice vs. Rate Confirmation Reconciliation (`POST /api/v1/loads/&#123;load_id&#125;/reconcile-invoice`)</h2>
            <form onSubmit={handleReconcile} className="grid gap-3 sm:grid-cols-4 text-xs">
              <select value={selectedLoadId} onChange={(e) => setSelectedLoadId(e.target.value)} className="rounded-lg border px-2.5 py-2">
                <option value="">Select Load…</option>
                {loadsList.map((l) => <option key={l.id} value={l.id}>{String(l.id).slice(0, 8)} · {l.origin_city || 'Load'}</option>)}
              </select>
              <input value={invNumber} onChange={(e) => setInvNumber(e.target.value)} placeholder="Invoice Number" className="rounded-lg border px-3 py-2" />
              <input type="number" step="0.01" value={invAmount} onChange={(e) => setInvAmount(e.target.value)} placeholder="Invoice Amount ($)" className="rounded-lg border px-3 py-2" />
              <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white">Reconcile Invoice</button>
            </form>
            {reconResult && (
              <div className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-slate-800">
                Result: {reconResult.status} · Variance: ${reconResult.variance ?? 0}
              </div>
            )}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr><th className="p-3">Load ID</th><th className="p-3">Customer</th><th className="p-3">Rate Con</th><th className="p-3">Carrier Invoice</th><th className="p-3">Variance</th><th className="p-3">Status</th></tr>
                </thead>
                <tbody className="divide-y">
                  {RECON_ROWS.map((r) => (
                    <tr key={r.load}>
                      <td className="p-3 font-mono font-bold text-blue-700">{r.load}</td>
                      <td className="p-3">{r.customer}</td>
                      <td className="p-3">${r.rateCon.toLocaleString()}</td>
                      <td className="p-3">${r.invoice.toLocaleString()}</td>
                      <td className="p-3 font-bold text-rose-700">{r.variance ? `+$${r.variance}` : '$0'}</td>
                      <td className="p-3">
                        <span className={`rounded-full px-2.5 py-0.5 font-semibold ${r.variance ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'advanced-ai' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><PhoneCall size={17} className="text-blue-600" /> AI Voice Check Calls (FR-068)</h2>
            <p className="mt-1 text-xs text-slate-500">Requires explicit jurisdictional consent &amp; compliance review before pilot activation.</p>
            <label className="mt-3 flex items-center gap-2 rounded-xl border bg-amber-50/50 p-3 text-xs font-semibold text-amber-900">
              <input type="checkbox" checked={voiceConsent} onChange={(e) => setVoiceConsent(e.target.checked)} />
              Recording &amp; two-party consent verified for carrier check-calls
            </label>
          </section>

          <section className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><Bot size={17} className="text-violet-600" /> Negotiation Agent Policy Caps (FR-069)</h2>
            <p className="mt-1 text-xs text-slate-500">Autonomous counter-offers stay strictly within broker-approved max buy rate.</p>
            <label className="mt-3 block text-xs font-semibold text-slate-700">
              Max Carrier Counter-Offer Cap ($)
              <input type="number" value={negMaxCap} onChange={(e) => setNegMaxCap(Number(e.target.value))} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
            </label>
          </section>

          <section className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><Cpu size={17} className="text-emerald-600" /> Predictive Pricing &amp; Autonomous Match (FR-070, FR-071)</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Model Drift</p><p className="mt-1 font-bold text-emerald-700">2.1% MAE (Healthy)</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-slate-500">Eligible Verified Carriers</p><p className="mt-1 font-bold text-blue-700">4 Matched · Human Override On</p></div>
            </div>
          </section>

          <section className="rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-slate-900"><Globe size={17} className="text-cyan-600" /> Multilingual Correspondence (FR-072)</h2>
            <textarea rows={2} value={langText} onChange={(e) => setLangText(e.target.value)} className="mt-2 w-full rounded-lg border p-2.5 text-xs" />
            <div className="mt-2 flex items-center justify-between">
              <button type="button" onClick={() => setTranslated(`EN Translation: ${langText}`)} className="rounded-lg bg-cyan-700 px-3 py-1.5 text-xs font-semibold text-white">
                Translate (Preserve Original)
              </button>
              <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 size={13} /> Original preserved</span>
            </div>
            <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">{translated}</p>
          </section>
        </div>
      )}
    </div>
  );
}
