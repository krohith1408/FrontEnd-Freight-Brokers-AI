import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, Upload, ArrowRight, RefreshCw, Inbox as InboxIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { connectEmail, listRfqs, uploadRfq, syncEmail, displayStatus } from '../api';
import { responseStatusLabel, quoteTotal } from '../components/common/RfqWorkflow';

const PAGE_SIZE = 10;
const money = value => value == null || value === '' ? '—' : Number(value).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const field = (rfq, ...keys) => keys.map(key => rfq?.[key]).find(value => value !== null && value !== undefined && value !== '') ?? null;
const workflow = rfq => String(field(rfq, 'workflow_status', 'status') || '').toUpperCase();
const needsBrokerReview = rfq => {
  const hasDestination = Boolean(rfq.destination_zip || (rfq.destination_city && rfq.destination_state));
  const missing = rfq.missing_fields || rfq.missing_required_fields || [];
  return !hasDestination || missing.some(key => !(hasDestination && ['destination','destination_city','destination_state','destination_zip','to_address'].includes(key)) && !rfq[key]);
};

export default function RFQInbox({ onNavigate, onSelectRFQ }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [source, setSource] = useState('All');
  const [response, setResponse] = useState('All');
  const [page, setPage] = useState(0);
  const [showUpload, setShowUpload] = useState(false);
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [total, setTotal] = useState(null);
  const loadingRef = useRef(false);

  const load = useCallback(async (silent = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    if (!silent) setBusy(true);
    setError('');
    try {
      const params = { skip: page * PAGE_SIZE, limit: PAGE_SIZE, is_rfq: true };
      if (status !== 'All') params.status = status;
      if (source !== 'All') params.source_type = source;
      if (response !== 'All') params.customer_response_status = response;
      const data = await listRfqs(params);
      setItems(data.items || []);
      setTotal(data.total ?? data.count ?? null);
    } catch (e) {
      setError(e.message || 'Unable to load RFQs.');
      setItems([]);
    } finally {
      loadingRef.current = false;
      setBusy(false);
    }
  }, [page, status, source, response]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(true), 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  const rows = useMemo(() => items.filter(r => `${r.customer_company || ''} ${r.customer_name || ''} ${r.customer_email || ''} ${r.origin_city || ''} ${r.origin_state || ''} ${r.destination_city || ''} ${r.destination_state || ''} ${r.equipment_type || ''}`.toLowerCase().includes(query.toLowerCase())), [items, query]);
  const handleUpload = async e => {
    e.preventDefault();
    const file = e.currentTarget.elements.file.files[0];
    if (!file) return;
    setBusy(true); setError('');
    try {
      const created = await uploadRfq(file);
      if (!created.is_rfq) throw new Error('The uploaded document was not classified as an RFQ.');
      setNotice(`${file.name} was uploaded and extracted.`); setShowUpload(false);
      onSelectRFQ(created.id); onNavigate('review');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const handleSync = async () => {
    setBusy(true); setError('');
    try {
      await connectEmail();
      const result = await syncEmail(100);
      setNotice(`Inbox sync complete: ${result.rfq_count ?? '—'} RFQs found across ${result.processed_count ?? '—'} messages.`);
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const company = r => r.customer_company || r.shipper_company || r.customer_name || 'Company not provided';
  const person = r => r.customer_name || '—';
  const totalQuote = r => field(r, 'recommended_quote_total', 'quote_amount', 'draft_quote_amount', 'total_quote_amount') ?? quoteTotal(r);
  const received = r => field(r, 'received_at', 'created_at', 'email_received_at');
  const goToRfq = r => {
    onSelectRFQ(r.id);
    const hasMissing = needsBrokerReview(r);
    const sourceType = String(r.source_type || r.source || '').toUpperCase();
    const sharedInbox = sourceType.includes('SHARED_INBOX') || sourceType.includes('EMAIL_INBOX') || sourceType === 'INBOX' || sourceType === 'EMAIL' || sourceType === 'SHARED_EMAIL';
    const needsPricingReview = workflow(r) === 'PENDING_REVIEW' && totalQuote(r) == null;
    onNavigate(hasMissing || (!sharedInbox && workflow(r) === 'PENDING_REVIEW') || (sharedInbox && needsPricingReview) ? 'review' : 'quote-builder');
  };
  const pageCount = total == null ? null : Math.max(1, Math.ceil(total / PAGE_SIZE));

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">RFQ Inbox</h1><p className="text-sm text-slate-500">Incoming freight requests and customer quote progress{total == null ? '' : ` · ${total} RFQs`}</p></div><div className="flex gap-2"><button onClick={handleSync} disabled={busy} className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2.5 text-sm"><InboxIcon size={15}/>{busy ? 'Working…' : 'Sync inbox'}</button><button onClick={() => setShowUpload(true)} className="flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white"><Upload size={16}/>Upload RFQ</button></div></header>
    {notice && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}{error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="flex flex-wrap gap-3 rounded-xl border bg-white p-4"><div className="relative min-w-56 flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search company, customer, or lane" className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm"/></div><label className="sr-only" htmlFor="rfq-workflow-filter">Workflow status</label><select id="rfq-workflow-filter" value={status} onChange={e => { setPage(0); setStatus(e.target.value); }} className="rounded-lg border px-3 text-sm"><option value="All">All workflow statuses</option>{['PENDING_REVIEW','APPROVED','QUOTED'].map(s => <option key={s} value={s}>{displayStatus(s)}</option>)}</select><label className="sr-only" htmlFor="rfq-source-filter">RFQ source</label><select id="rfq-source-filter" value={source} onChange={e => { setPage(0); setSource(e.target.value); }} className="rounded-lg border px-3 text-sm"><option value="All">All sources</option><option value="SHARED_INBOX">Shared inbox</option><option value="MANUAL_UPLOAD">Manual upload</option></select><label className="sr-only" htmlFor="rfq-response-filter">Customer response</label><select id="rfq-response-filter" value={response} onChange={e => { setPage(0); setResponse(e.target.value); }} className="rounded-lg border px-3 text-sm"><option value="All">All customer responses</option>{['NOT_SENT','AWAITING_REPLY','REPLY_RECEIVED','ACCEPTED','DECLINED'].map(s => <option key={s} value={s}>{responseStatusLabel(s)}</option>)}</select><button onClick={() => load()} disabled={busy} className="flex items-center gap-2 rounded-lg border px-3 text-sm"><RefreshCw size={14} className={busy ? 'animate-spin' : ''}/>Refresh</button></div>
    <div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Company / Customer','Lane','Pickup','Equipment','Quote total','Workflow','Customer response','Action'].map(x => <th key={x} className="p-4">{x}</th>)}</tr></thead><tbody className="divide-y">{rows.map(r => <tr key={r.id} className="hover:bg-slate-50"><td className="p-4"><b className="text-blue-700">{company(r)}</b><div className="font-medium">{person(r)}</div><small className="text-slate-500">{r.customer_email || 'Email unavailable'}</small></td><td className="p-4">{[r.origin_city,r.origin_state].filter(Boolean).join(', ') || r.origin_raw || '—'} → {[r.destination_city,r.destination_state].filter(Boolean).join(', ') || r.destination_raw || '—'}</td><td className="p-4">{r.pickup_date || '—'}<div className="text-xs text-slate-500">Received: {received(r) ? new Date(received(r)).toLocaleString() : 'Unavailable'}</div></td><td className="p-4">{r.equipment_type || '—'}</td><td className="p-4 font-semibold">{money(totalQuote(r))}</td><td className="p-4"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs">{displayStatus(workflow(r) || 'UNKNOWN')}</span></td><td className="p-4"><span className="text-xs">{responseStatusLabel(r.customer_response_status)}</span></td><td className="p-4"><button onClick={() => goToRfq(r)} className="flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs text-white">{needsBrokerReview(r)||workflow(r)==='PENDING_REVIEW'&&totalQuote(r)==null ? 'Review required data' : 'View workflow'}<ArrowRight size={14}/></button></td></tr>)}{!rows.length && <tr><td colSpan="8" className="p-8 text-center text-slate-500">{busy ? 'Loading RFQs…' : error ? 'RFQs could not be loaded.' : 'No RFQs match these filters.'}</td></tr>}</tbody></table></div>
    <div className="flex items-center justify-between text-sm text-slate-600"><span>{total == null ? `${rows.length} RFQs on this page` : `Page ${page + 1}${pageCount == null ? '' : ` of ${pageCount}`} · ${total} RFQs`}</span><div className="flex gap-2"><button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0 || busy} className="rounded-lg border bg-white p-2 disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={16}/></button><button onClick={() => setPage(p => p + 1)} disabled={busy || rows.length < PAGE_SIZE || (pageCount != null && page + 1 >= pageCount)} className="rounded-lg border bg-white p-2 disabled:opacity-40" aria-label="Next page"><ChevronRight size={16}/></button></div></div>
    {showUpload && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4"><div className="w-full max-w-lg space-y-5 rounded-2xl bg-white p-6"><div className="flex justify-between"><h2 className="font-bold">Upload RFQ email or document</h2><button type="button" onClick={() => setShowUpload(false)} aria-label="Close upload">✕</button></div><form onSubmit={handleUpload} className="space-y-4"><label className="block rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 p-8 text-center text-sm">Choose an email, PDF, or image<input name="file" required type="file" accept=".pdf,.eml,.msg,.png,.jpg,.jpeg,.txt" className="mt-4 block w-full"/></label><button disabled={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-white">{busy ? 'Uploading…' : 'Upload & extract'}</button></form></div></div>}
  </div>;
}
