import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, ArrowLeft, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import { calculateQuotation, getRfq, getRfqQuotations, getEmail, listRfqs, reviewQuotation, approveQuotation, sendQuotation, updateRfq } from '../api';
import RfqWorkflow, { latestQuotation, quotationData, quoteTotal, hasQuoteDelivery } from '../components/common/RfqWorkflow';
import { readBrokerRules, readDispatchMap, writeDispatchEntry } from '../utils/dispatchStore';

const money = value => { if (value == null || value === '') return 'Unavailable'; const numeric = Number(value); return Number.isFinite(numeric) ? numeric.toLocaleString('en-US', { style: 'currency', currency: 'USD' }) : String(value); };
const pick = (object, ...keys) => keys.map(key => object?.[key]).find(value => value !== undefined && value !== null) ?? null;
const costs = [
  ['Carrier cost', ['carrier_cost_total', 'carrier_cost_est', 'carrier_cost', 'carrier_cost_amount', 'linehaul_cost']],
  ['Fuel', ['fuel_cost', 'fuel_surcharge']],
  ['Driver', ['driver_cost', 'driver_pay']],
  ['Tolls', ['toll_cost', 'tolls']],
  ['Equipment', ['equipment_cost']],
  ['Accessorials', ['accessorial_cost', 'accessorial_charges']],
  ['Operating cost total', ['total_operating_cost', 'total_cost']],
  ['Estimated margin', ['profit_amount', 'margin_amount', 'estimated_margin']],
  ['Margin percent', ['markup_percent', 'margin_percent', 'margin_percentage']],
];
const sourceType = rfq => String(rfq?.source_type || rfq?.source || rfq?.intake_source || '').toUpperCase();
const isSharedInbox = rfq => { const source = sourceType(rfq); return source.includes('SHARED_INBOX') || source.includes('EMAIL_INBOX') || source === 'INBOX' || source === 'EMAIL' || source === 'SHARED_EMAIL'; };

export default function QuoteBuilder({ onNavigate, selectedRfqId }) {
  const [rfq, setRfq] = useState(null);
  const [quotation, setQuotation] = useState(null);
  const [replyEmail, setReplyEmail] = useState(null);
  const [quotationError, setQuotationError] = useState('');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sent, setSent] = useState(false);
  const [duplicateRfqs, setDuplicateRfqs] = useState([]);
  const [dispatchMap, setDispatchMap] = useState(() => readDispatchMap());
  const [marginOverride, setMarginOverride] = useState(false);
  const autoRetriedRef = useRef(null);

  const load = useCallback(async (silent = false) => {
    if (!selectedRfqId) { setError('Select an RFQ from the inbox first.'); setLoading(false); return; }
    if (!silent) setLoading(true);
    try {
      const record = await getRfq(selectedRfqId);
      setRfq(record);
      setDispatchMap(readDispatchMap());
      listRfqs({ skip: 0, limit: 100, is_rfq: true }).then((page) => {
        const matches = (page?.items || []).filter((other) => (
          other.id !== record.id
          && ((other.customer_email && record.customer_email && other.customer_email.toLowerCase() === record.customer_email.toLowerCase())
            || (other.customer_company && record.customer_company && other.customer_company.toLowerCase() === record.customer_company.toLowerCase()))
          && String(other.origin_city || '').toLowerCase() === String(record.origin_city || '').toLowerCase()
          && String(other.destination_city || '').toLowerCase() === String(record.destination_city || '').toLowerCase()
        ));
        setDuplicateRfqs(matches);
      }).catch(() => {});
      const replyId = record.customer_reply_email_id || record.reply_email_id;
      setReplyEmail(replyId ? await getEmail(replyId).catch(() => null) : null);
      let saved;
      try { saved = await getRfqQuotations(selectedRfqId); setQuotationError(''); }
      catch (quoteError) { saved = null; setQuotationError(quoteError.message || 'Quotation API unavailable.'); }
      const latest = latestQuotation(saved);
      setQuotation(latest);
      setAmount(current => current || (quoteTotal(latest) == null ? '' : String(quoteTotal(latest))));
      if (!silent) setError('');
    } catch (e) { setError(e.message || 'Unable to load quote data.'); }
    finally { if (!silent) setLoading(false); }
  }, [selectedRfqId]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(true), 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  const act = async callback => {
    setBusy(true); setError('');
    try { const result = await callback(); if (result) setQuotation(result); return result; }
    catch (e) { setError(e.message || 'Quote action failed.'); return null; }
    finally { setBusy(false); }
  };

  const data = useMemo(() => quotationData(quotation), [quotation]);
  const pricing = data.pricing || {};
  const costBreakdown = data.cost_breakdown || data.costs || {};
  const automaticWorkflow = data.automatic_workflow || {};
  const automaticBlockers = automaticWorkflow.mandatory_missing_fields || [];
  const customerTotal = amount !== '' && !isSharedInbox(rfq) ? amount : quoteTotal(quotation);
  const route = `${[rfq?.origin_city, rfq?.origin_state].filter(Boolean).join(', ') || rfq?.origin_raw || 'Origin unavailable'} → ${[rfq?.destination_city, rfq?.destination_state].filter(Boolean).join(', ') || rfq?.destination_raw || 'Destination unavailable'}`;
  const customer = rfq?.customer_name || rfq?.customer_company || 'Customer';
  const recipient = rfq?.customer_email || rfq?.input_snapshot?.customer_email || 'Customer email unavailable';
  const shared = isSharedInbox(rfq);
  const deliveryError = rfq?.email_delivery_error || rfq?.delivery_error || quotation?.email_delivery_error || quotation?.delivery_error;
  const responseEmailId = rfq?.customer_reply_email_id || rfq?.reply_email_id;
  const status = quotation?.status || rfq?.status || rfq?.workflow_status;
  const totalForEmail = !shared && amount !== '' ? amount : quoteTotal(quotation);
  const canSendApproved = quotation && !hasQuoteDelivery(rfq, quotation) && String(quotation.status || '').toUpperCase() === 'APPROVED';
  const rules = useMemo(() => readBrokerRules(), []);
  const marginPct = pick(pricing, 'markup_percent', 'margin_percent', 'margin_percentage');
  const belowMinMargin = marginPct != null && Number(marginPct) < Number(rules.minMarginPct || 10);
  const quoteOutcome = dispatchMap[selectedRfqId]?.outcome || 'Pending';
  const expiryDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + Number(rules.quoteExpiryDays || 7));
    return d.toLocaleDateString();
  }, [rules.quoteExpiryDays]);

  const setOutcome = (nextOutcome) => {
    const patch = nextOutcome === 'Won' ? { outcome: nextOutcome, confirmed: true } : { outcome: nextOutcome };
    const next = writeDispatchEntry(selectedRfqId, patch);
    setDispatchMap(next);
    const note = `[${new Date().toLocaleString()}] Quote outcome updated: ${nextOutcome}`;
    updateRfq(selectedRfqId, { broker_notes: [rfq?.broker_notes, note].filter(Boolean).join('\n') }).catch(() => {});
  };

  const calculate = () => act(async () => {
    const result = await calculateQuotation(selectedRfqId);
    setAmount(quoteTotal(result) == null ? '' : String(quoteTotal(result)));
    return result;
  });
  const save = () => act(() => reviewQuotation(quotation.id, { quote_amount: amount === '' ? undefined : Number(amount), broker_notes: notes }));
  const approve = async () => {
    const saved = await save();
    if (saved) await act(() => approveQuotation(saved.id));
  };
  const sendApproved = async () => {
    if (!window.confirm(`Send this customer quote to ${recipient}? Only shipment details and the total quote are included.`)) return;
    const result = await act(() => sendQuotation(quotation.id));
    if (result && (['SENT', 'DELIVERED'].includes(String(result.status || result.delivery_status || '').toUpperCase()) || result.sent_at)) {
      setSent(true);
      await load(true);
    }
  };
  const retryAutomatic = async () => {
    const result = await act(() => calculateQuotation(selectedRfqId));
    if (result) await load(true);
  };

  useEffect(() => {
    if (!selectedRfqId || !shared || !quotation || hasQuoteDelivery(rfq, quotation)) return;
    if (automaticBlockers.length === 0 || autoRetriedRef.current === selectedRfqId || busy) return;
    autoRetriedRef.current = selectedRfqId;
    retryAutomatic();
  }, [selectedRfqId, shared, quotation, rfq, automaticBlockers.length, busy]);

  if (loading && !rfq) return <div className="rounded-xl border bg-white p-6">Loading RFQ quote workflow…</div>;
  if (!rfq) return <div className="rounded-xl border bg-white p-6"><p role="alert" className="text-red-700">{error || 'RFQ unavailable.'}</p><button onClick={() => onNavigate('inbox')} className="mt-3 text-blue-700">Back to inbox</button></div>;
  const sourceTypeLabel = shared ? 'Shared inbox · automatic workflow' : 'Manual RFQ · broker controlled';

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-blue-700">{rfq.customer_company || rfq.customer_name || 'Unknown company'}</p><h1 className="text-2xl font-bold">Quote & customer confirmation</h1><p className="text-sm text-slate-500">{sourceTypeLabel}</p></div><div className="flex gap-2"><button onClick={() => load()} disabled={loading} className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm"><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/>Refresh</button><button onClick={() => onNavigate('review')} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><ArrowLeft size={14}/>RFQ details</button></div></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {duplicateRfqs.length > 0 && <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900"><AlertTriangle size={17} className="mt-0.5 shrink-0" /><div><b>Potential duplicate RFQ detected ({duplicateRfqs.length})</b><p className="text-xs text-amber-800">Another RFQ for this customer and lane ({route}) already exists: {duplicateRfqs.map(d => d.id).join(', ')}.</p></div></div>}
    {belowMinMargin && <div role="status" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-900"><ShieldAlert size={17} className="mt-0.5 shrink-0" /><div className="flex-1"><b>Minimum margin guardrail triggered ({marginPct}% &lt; {rules.minMarginPct}%)</b><p className="text-xs text-rose-800">This quote is below your configured {rules.minMarginPct}% minimum margin threshold.</p>{!shared && <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={marginOverride} onChange={e => setMarginOverride(e.target.checked)} /> Broker override: allow approval/send below minimum margin</label>}</div></div>}
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 text-sm">
      <div className="flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-600" /><span className="font-semibold text-slate-800">Quote Outcome:</span></div>
      <div className="flex flex-wrap gap-1.5">
        {['Pending', 'Won', 'Lost'].map((opt) => (
          <button key={opt} type="button" onClick={() => setOutcome(opt)} className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${quoteOutcome === opt ? (opt === 'Won' ? 'bg-emerald-600 text-white' : opt === 'Lost' ? 'bg-rose-600 text-white' : 'bg-blue-600 text-white') : 'border bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>{opt}</button>
        ))}
      </div>
    </section>
    {deliveryError && <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={17}/><span>Quote email delivery issue reported by the API: {String(deliveryError)}</span></div>}
    {sent && hasQuoteDelivery(rfq, quotation) && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">The API reports that the quote was sent. Customer response is tracked separately below.</p>}
    <RfqWorkflow rfq={rfq} quotation={quotation}/>
    {responseEmailId && <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><h2 className="font-semibold">Customer reply · {replyEmail?.received_at ? new Date(replyEmail.received_at).toLocaleString() : 'received time unavailable'}</h2>{replyEmail ? <details className="mt-2"><summary className="cursor-pointer text-sm font-medium">Open customer reply</summary><p className="mt-2 text-sm"><b>Subject:</b> {replyEmail.subject || 'Customer reply'}</p><pre className="mt-2 whitespace-pre-wrap text-sm">{replyEmail.body_text || replyEmail.snippet || 'Reply content unavailable.'}</pre></details> : <p className="mt-1 text-sm text-slate-700">Reply content could not be loaded. Refresh the RFQ to retry.</p>}<p className="mt-2 text-xs text-slate-600">Review the customer response and confirm next steps. No load is booked automatically.</p></section>}
    {shared && automaticBlockers.length > 0 && <section role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4"><h2 className="font-semibold text-amber-950">Automatic email is waiting on required data</h2><p className="mt-1 text-sm text-amber-900">The backend has not approved or sent this quote. It reports these missing fields or pricing checks:</p><ul className="mt-2 list-inside list-disc text-sm text-amber-950">{automaticBlockers.map(item => <li key={item}>{String(item).replaceAll('_', ' ')}</li>)}</ul><div className="mt-3 flex flex-wrap gap-2"><button onClick={retryAutomatic} disabled={busy} className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50">{busy ? 'AI routing & sending…' : 'AI Auto-Route & Send Quote'}</button><button onClick={() => onNavigate('review')} className="rounded-lg border border-amber-400 bg-white px-3 py-2 text-sm font-semibold text-amber-900">Review RFQ data</button></div></section>}
    {shared && quotation?.automatic_send && !quotation?.sent_at && deliveryError && <section className="rounded-xl border border-red-200 bg-red-50 p-4"><h2 className="font-semibold text-red-900">Automatic email delivery failed</h2><p className="mt-1 text-sm text-red-800">{String(deliveryError)}</p><button onClick={retryAutomatic} disabled={busy} className="mt-3 rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Retrying…' : 'Retry automatic delivery'}</button><p className="mt-2 text-xs text-red-800">This calls the idempotent calculate endpoint. It does not call the send endpoint.</p></section>}
    <section className="rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Internal cost estimate</h2><p className="text-xs text-slate-500">Latest saved calculation returned by the quotation API. Unavailable values are not estimated in the browser.</p></div>{!shared && <button onClick={calculate} disabled={busy} className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white">{busy ? 'Calculating…' : quotation ? 'Recalculate quote' : 'Calculate quote'}</button>}</div>
      {quotationError && <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Saved quote data could not be loaded: {quotationError}</p>}
      {!quotation ? <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">{shared ? 'Waiting for the backend to persist the automatic calculation. This page refreshes every 10 seconds.' : 'Calculate a quote to load the backend cost estimate.'}</p> : <><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{costs.map(([label, keys]) => { const value = pick(costBreakdown, ...keys) ?? pick(pricing, ...keys) ?? pick(data, ...keys); const isPercent = label === 'Margin percent'; return <div key={label} className="rounded-xl border bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold">{value == null ? 'Unavailable' : isPercent ? `${value}%` : money(value)}</p></div>; })}<div className="rounded-xl border border-blue-200 bg-blue-50 p-4"><p className="text-xs text-blue-800">Recommended customer total</p><p className="mt-1 font-bold text-blue-950">{money(quoteTotal(quotation))}</p></div></div>{(data.line_items || quotation.line_items || []).length > 0 && <details className="mt-4 rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Calculation line items</summary><div className="mt-3 space-y-2">{(data.line_items || quotation.line_items).map((item, i) => <div key={item.id || i} className="flex justify-between gap-3 border-b pb-2 text-sm"><span>{item.label || item.name || item.description || `Item ${i + 1}`}</span><span>{money(item.amount ?? item.cost)}</span></div>)}</div></details>}<details className="mt-4 rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">All returned calculation data</summary><pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(data, null, 2)}</pre></details><p className="mt-3 text-xs text-slate-500">Calculation status: {status || 'Unavailable'}{quotation.updated_at ? ` · Updated ${new Date(quotation.updated_at).toLocaleString()}` : ''}</p></>}
    </section>
    <section className="rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Customer quote email template</h2><p className="text-xs text-slate-500">Customer-facing preview includes shipment details and total only. Internal costs and margins are excluded.</p></div>{shared && <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">Sent automatically by backend when eligible</span>}</div><div className="mt-4 overflow-hidden rounded-xl border"><div className="space-y-2 border-b bg-slate-50 p-4 text-sm"><p><b>To:</b> {recipient}</p><p><b>Subject:</b> Freight quote · {route}</p></div><div className="space-y-3 p-4 text-sm leading-6"><p>Hello {customer},</p><p>Thank you for your freight request. Here is the quote for the shipment below:</p><div className="rounded-lg bg-slate-50 p-3"><p><b>Lane:</b> {route}</p><p><b>Pickup:</b> {rfq.pickup_date || 'Unavailable'} · <b>Delivery:</b> {rfq.delivery_date || 'Unavailable'}</p><p><b>Equipment:</b> {rfq.equipment_type || 'Unavailable'} · <b>Freight:</b> {rfq.commodity || rfq.item_transport || 'Unavailable'}</p><p className="mt-2 text-lg font-bold">Total quote: {money(totalForEmail)}</p><p className="mt-1 text-xs text-slate-600"><b>Valid until:</b> {expiryDate} · <b>Exclusions:</b> Detention, layover, lumper, and hazmat/special permits unless listed above.</p></div><p>Please reply to this email to confirm whether you accept this quote. We will review your response and confirm next steps.</p><p>Thank you,<br/>{rules.brokerSignature || 'FreightIQ Freight Team'}</p></div></div>
      <div className="mt-4 space-y-3 border-t pt-4">{!shared && <><label className="block text-sm">Broker note (internal)<textarea value={notes} onChange={e => setNotes(e.target.value)} rows="2" className="mt-1 w-full rounded-lg border p-3" placeholder="Internal notes are not included in the customer email"/></label><div className="flex flex-wrap gap-2">{quotation && <button onClick={save} disabled={busy} className="rounded-lg border px-4 py-2 text-sm">Save draft</button>}{quotation && !['APPROVED','SENT','DELIVERED'].includes(String(quotation.status || '').toUpperCase()) && <button onClick={approve} disabled={busy || !totalForEmail || (belowMinMargin && !marginOverride)} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-50">Approve manual quote</button>}</div></>}{canSendApproved && <button onClick={sendApproved} disabled={busy || (belowMinMargin && !marginOverride)} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Sending…' : deliveryError ? 'Retry quote email' : 'Send approved quote'}</button>}{shared && !canSendApproved && !automaticBlockers.length && <p className="text-xs text-slate-500">The backend sends eligible Shared Inbox quotes automatically. This manual send action becomes available if the backend reports an approved, unsent quotation.</p>}</div>
    </section>
  </div>;
}
