import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  Mail,
  RefreshCw,
  Send,
  Upload,
} from 'lucide-react';
import {
  approveSendCommDraft,
  createCommDraft,
  exportLoadsCsvBlob,
  getLoadTimeline,
  getRateConfirmationPdf,
  listCarriers,
  listLoads,
  updateLoadStatus,
  uploadLoadPod,
} from '../api';
import { downloadCsv } from '../utils/dispatchStore';

const STATUS_FILTERS = ['All', 'DRAFT', 'TENDERED', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'POD_RECEIVED', 'EXCEPTION'];

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Loads() {
  const [filter, setFilter] = useState('All');
  const [loads, setLoads] = useState([]);
  const [carriers, setCarriers] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [assignCarrierId, setAssignCarrierId] = useState('');
  const [carrierRate, setCarrierRate] = useState('');
  const [nextStatus, setNextStatus] = useState('TENDERED');
  const [podWeight, setPodWeight] = useState('');
  const [podNotes, setPodNotes] = useState('');
  const [draft, setDraft] = useState(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [loadsRes, carriersRes] = await Promise.all([
        listLoads(filter),
        listCarriers().catch(() => []),
      ]);
      const loadRows = Array.isArray(loadsRes) ? loadsRes : loadsRes?.items || loadsRes?.loads || [];
      const carrierRows = Array.isArray(carriersRes) ? carriersRes : carriersRes?.items || carriersRes?.carriers || [];
      setLoads(loadRows);
      setCarriers(carrierRows);
    } catch (e) {
      setError(e.message || 'Unable to load backend loads.');
      setLoads([]);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selected = useMemo(
    () => loads.find((l) => l.id === selectedId) || null,
    [loads, selectedId],
  );

  useEffect(() => {
    if (!selected?.id) {
      setTimeline([]);
      return;
    }
    setAssignCarrierId(selected.carrier_id || '');
    setCarrierRate(selected.carrier_rate ?? '');
    setNextStatus(selected.status || 'TENDERED');
    getLoadTimeline(selected.id)
      .then((res) => setTimeline(Array.isArray(res) ? res : res?.items || res?.timeline || []))
      .catch(() => setTimeline([]));
  }, [selected?.id]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setError('');
    setNotice('');
    try {
      await updateLoadStatus(selected.id, {
        status: nextStatus,
        carrier_id: assignCarrierId || undefined,
        carrier_rate: carrierRate === '' ? undefined : Number(carrierRate),
        actor: 'broker',
      });
      setNotice(`Load updated to ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to update load status (verify carrier FMCSA status first).');
    }
  };

  const openRateConPdf = async (loadItem) => {
    setError('');
    try {
      const blob = await getRateConfirmationPdf(loadItem.id);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err) {
      setError(err.message || 'Could not download Rate Confirmation PDF.');
    }
  };

  const handlePodUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    setError('');
    setNotice('');
    try {
      const res = await uploadLoadPod(selected.id, file, podWeight, podNotes);
      const statusText = res?.status || 'POD_RECEIVED';
      setNotice(`POD uploaded (${statusText})${statusText === 'EXCEPTION' ? ' — Weight mismatch >5% flagged!' : '.'}`);
      await loadData();
      const tl = await getLoadTimeline(selected.id).catch(() => []);
      setTimeline(Array.isArray(tl) ? tl : tl?.items || []);
    } catch (err) {
      setError(err.message || 'POD upload failed.');
    }
  };

  const handleApproveAndSendEmail = async () => {
    if (!draft || !selected) return;
    setSendingEmail(true);
    setError('');
    setNotice('');
    try {
      const created = await createCommDraft({
        draft_type: draft.draft_type,
        recipient_email: draft.recipient_email,
        subject: draft.subject,
        body: draft.body,
        rfq_id: selected.rfq_id || undefined,
        load_id: selected.id,
      });
      const draftId = created?.id || created?.draft_id;
      if (draftId) {
        await approveSendCommDraft(draftId);
        setNotice(`Email approved and sent via SMTP to ${draft.recipient_email}.`);
        setDraft(null);
      }
    } catch (err) {
      setError(err.message || 'Could not send email draft.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const blob = await exportLoadsCsvBlob();
      if (blob instanceof Blob) {
        downloadBlob(blob, 'loads.csv');
        return;
      }
    } catch {}
    downloadCsv(
      'loads.csv',
      ['Load ID', 'Customer', 'Origin', 'Destination', 'Status', 'Carrier Rate', 'Customer Rate'],
      loads.map((l) => [l.id, l.customer_name || l.customer_company, l.origin_city, l.destination_city, l.status, l.carrier_rate, l.customer_rate]),
    );
  };

  if (selected) {
    const lane = `${[selected.origin_city, selected.origin_state].filter(Boolean).join(', ') || selected.origin_raw || 'Origin'} → ${[selected.destination_city, selected.destination_state].filter(Boolean).join(', ') || selected.destination_raw || 'Destination'}`;
    return (
      <div className="space-y-5">
        <button onClick={() => setSelectedId(null)} className="text-sm font-semibold text-blue-700 hover:underline">
          ← Back to loads
        </button>
        {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={16} /> {error}</div>}
        {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={16} /> {notice}</div>}

        <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
            <div>
              <p className="font-mono text-xs font-bold text-blue-700">LOAD {selected.id}</p>
              <h1 className="text-2xl font-bold text-slate-900">{selected.customer_company || selected.customer_name || 'Customer Load'}</h1>
              <p className="text-sm text-slate-600">{lane}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => openRateConPdf(selected)} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800">
                <FileText size={14} /> Rate Confirmation PDF
              </button>
              <span className="rounded-full bg-blue-100 px-3 py-1.5 text-xs font-bold text-blue-800">{selected.status}</span>
            </div>
          </div>

          {/* Assign Carrier & Update Status */}
          <form onSubmit={handleStatusUpdate} className="grid gap-3 rounded-xl border bg-slate-50 p-4 sm:grid-cols-4">
            <label className="text-xs font-semibold text-slate-700">
              Assign Carrier (FMCSA Verified)
              <select value={assignCarrierId} onChange={(e) => setAssignCarrierId(e.target.value)} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-sm">
                <option value="">Select carrier…</option>
                {carriers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.verification_status || 'UNVERIFIED'})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Carrier Rate ($)
              <input type="number" step="0.01" value={carrierRate} onChange={(e) => setCarrierRate(e.target.value)} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm" />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Load Status
              <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-sm">
                {STATUS_FILTERS.filter((s) => s !== 'All').map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <div className="flex items-end">
              <button type="submit" className="w-full rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                Assign &amp; Update Status
              </button>
            </div>
          </form>

          {/* POD Upload & Weight Mismatch */}
          <div className="rounded-xl border p-4 space-y-3">
            <h2 className="font-bold text-slate-900">POD Upload &amp; Weight Mismatch Check (&gt;5% → EXCEPTION)</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input type="number" placeholder="Delivered Weight (lbs)" value={podWeight} onChange={(e) => setPodWeight(e.target.value)} className="rounded-lg border px-3 py-2 text-sm" />
              <input placeholder="POD Notes" value={podNotes} onChange={(e) => setPodNotes(e.target.value)} className="rounded-lg border px-3 py-2 text-sm" />
              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-blue-500 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                <Upload size={14} /> Upload POD (PDF / Image)
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={handlePodUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* Approval-First Email Draft & Send */}
          <div className="space-y-3">
            <h2 className="font-bold text-slate-900">Approval-First Email Communication (SMTP)</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDraft({
                  draft_type: 'STATUS_UPDATE',
                  recipient_email: selected.customer_email || '',
                  subject: `Shipment Status Update · ${lane}`,
                  body: `Hello,\n\nYour shipment (${lane}) is currently ${selected.status}.\n\nThank you,\nFreightIQ Operations`,
                })}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-slate-50"
              >
                <Mail size={14} /> Draft Customer Status Email
              </button>
              <button
                type="button"
                onClick={() => setDraft({
                  draft_type: 'CARRIER_OUTREACH',
                  recipient_email: carriers.find((c) => c.id === assignCarrierId)?.email || '',
                  subject: `Rate Confirmation & Dispatch · ${lane}`,
                  body: `Hello,\n\nPlease confirm dispatch for load ${selected.id} (${lane}) at carrier rate $${carrierRate || selected.carrier_rate || ''}.\n\nThank you,\nFreightIQ Dispatch`,
                })}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-slate-50"
              >
                <Mail size={14} /> Draft Carrier Outreach
              </button>
            </div>
            {draft && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-2.5 text-xs">
                <input placeholder="Recipient Email" value={draft.recipient_email} onChange={(e) => setDraft({ ...draft, recipient_email: e.target.value })} className="w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                <input placeholder="Subject" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className="w-full rounded-lg border bg-white px-3 py-2 text-sm" />
                <textarea rows={3} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className="w-full rounded-lg border bg-white p-3 text-sm" />
                <div className="flex gap-2">
                  <button type="button" disabled={sendingEmail || !draft.recipient_email} onClick={handleApproveAndSendEmail} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                    <Send size={13} /> {sendingEmail ? 'Sending…' : 'Approve & Send Email'}
                  </button>
                  <button type="button" onClick={() => setDraft(null)} className="rounded-lg border bg-white px-3 py-2">Cancel</button>
                </div>
              </div>
            )}
          </div>

          {/* Audit Timeline */}
          <div>
            <h2 className="font-bold text-slate-900">Load Activity Timeline</h2>
            {timeline.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No timeline entries recorded yet.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {timeline.map((ev, i) => (
                  <div key={ev.id || i} className="flex items-center justify-between rounded-xl border bg-slate-50 px-4 py-2.5 text-xs">
                    <span className="font-semibold text-slate-900"><FileCheck2 size={13} className="mr-1.5 inline text-emerald-600" />{ev.action || ev.event_type || ev.status}</span>
                    <span className="text-slate-500">{ev.actor || 'system'} · {ev.created_at ? new Date(ev.created_at).toLocaleString() : ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Loads &amp; Execution Board</h1>
          <p className="text-sm text-slate-500">Live backend loads (`GET /api/v1/loads`), Rate Con PDF, POD matching &amp; carrier dispatch.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Download size={14} /> Export loads.csv
          </button>
          <button type="button" onClick={loadData} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${filter === s ? 'bg-blue-700 text-white' : 'border bg-white text-slate-700'}`}>
            {s}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>{['Load ID', 'Customer', 'Lane', 'Carrier Rate', 'Customer Rate', 'Status', 'Actions'].map((x) => <th key={x} className="p-4">{x}</th>)}</tr>
          </thead>
          <tbody className="divide-y">
            {loads.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50">
                <td className="p-4 font-mono text-xs font-bold text-blue-700">{String(l.id).slice(0, 8)}…</td>
                <td className="p-4 font-medium">{l.customer_company || l.customer_name || '—'}</td>
                <td className="p-4">{[l.origin_city, l.origin_state].filter(Boolean).join(', ') || '—'} → {[l.destination_city, l.destination_state].filter(Boolean).join(', ') || '—'}</td>
                <td className="p-4">{l.carrier_rate != null ? `$${Number(l.carrier_rate).toLocaleString()}` : '—'}</td>
                <td className="p-4 font-semibold text-emerald-700">{l.customer_rate != null ? `$${Number(l.customer_rate).toLocaleString()}` : '—'}</td>
                <td className="p-4"><span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">{l.status}</span></td>
                <td className="p-4">
                  <div className="flex gap-3">
                    <button onClick={() => setSelectedId(l.id)} className="font-semibold text-blue-700 hover:underline">Manage →</button>
                    <button onClick={() => openRateConPdf(l)} className="text-xs text-slate-600 hover:text-slate-900">Rate Con PDF</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loads.length && (
          <p className="p-8 text-center text-sm text-slate-500">
            {loading ? 'Loading loads…' : 'No loads found for this status. Convert a confirmed quote in Confirmed Orders to create a load.'}
          </p>
        )}
      </div>
    </div>
  );
}
