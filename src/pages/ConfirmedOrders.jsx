import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Navigation,
  PackageCheck,
  Play,
  RefreshCw,
  Truck,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { createLoadFromQuote, getRfqQuotations, listRfqs, updateRfq } from '../api';
import { latestQuotation } from '../components/common/RfqWorkflow';
import {
  DISPATCH_STAGES,
  getDispatchStage,
  isCustomerConfirmedRfq,
  isReplyReadyToConfirm,
  readDispatchMap,
  writeDispatchEntry,
} from '../utils/dispatchStore';

const money = (amount, currency = 'USD') =>
  amount == null
    ? '—'
    : new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

const stageBadge = {
  CONFIRMED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  READY_FOR_PICKUP: 'bg-amber-100 text-amber-800 border-amber-200',
  IN_TRANSIT: 'bg-blue-100 text-blue-800 border-blue-200',
  DELIVERED: 'bg-violet-100 text-violet-800 border-violet-200',
};

export default function ConfirmedOrders({ onNavigate, onSelectRFQ }) {
  const [rfqs, setRfqs] = useState([]);
  const [dispatchMap, setDispatchMap] = useState(() => readDispatchMap());
  const [tab, setTab] = useState('confirmed');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const page = await listRfqs({ skip: 0, limit: 100, is_rfq: true });
      setRfqs(page?.items || []);
      setDispatchMap(readDispatchMap());
    } catch (e) {
      setError(e.message || 'Unable to load confirmed orders.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(true), 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  const confirmedOrders = useMemo(
    () => rfqs.filter((r) => isCustomerConfirmedRfq(r, dispatchMap)),
    [rfqs, dispatchMap],
  );
  const awaitingConfirm = useMemo(
    () => rfqs.filter((r) => isReplyReadyToConfirm(r, dispatchMap)),
    [rfqs, dispatchMap],
  );

  const updateOrderStage = async (rfq, stage, label) => {
    const next = writeDispatchEntry(rfq.id, { confirmed: true, stage });
    setDispatchMap(next);
    setNotice(`${rfq.customer_company || rfq.customer_name || 'Order'}: ${label}`);
    const noteLine = `[${new Date().toLocaleString()}] Dispatch update: ${label}`;
    const mergedNotes = [rfq.broker_notes, noteLine].filter(Boolean).join('\n');
    updateRfq(rfq.id, { broker_notes: mergedNotes }).catch(() => {});
  };

  const openRoute = (rfqId) => {
    onSelectRFQ?.(rfqId);
    onNavigate('route-map');
  };

  const openQuote = (rfqId) => {
    onSelectRFQ?.(rfqId);
    onNavigate('quote-builder');
  };

  const convertToLoad = async (rfq) => {
    try {
      const saved = await getRfqQuotations(rfq.id);
      const latest = latestQuotation(saved);
      if (!latest?.id) {
        setError('No saved quotation found for this RFQ to convert to a load.');
        return;
      }
      const created = await createLoadFromQuote(latest.id);
      writeDispatchEntry(rfq.id, { confirmed: true, loadId: created?.id || created?.load_id });
      setNotice(`Converted quote to backend Load ${created?.id || created?.load_id || ''}. Opening Loads board…`);
      onNavigate('loads');
    } catch (e) {
      setError(e.message || 'Could not convert quote to load.');
    }
  };

  const rows = tab === 'confirmed' ? confirmedOrders : awaitingConfirm;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 p-5 text-white shadow-md">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
            Customer Confirmed · Pickup & Vehicle Dispatch
          </p>
          <h1 className="mt-1 text-2xl font-bold">Confirmed Orders & Material Travel</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-white/20 bg-white/10 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('confirmed')}
              className={`rounded-md px-3 py-1.5 transition ${tab === 'confirmed' ? 'bg-white text-emerald-900 shadow-sm' : 'text-white/80 hover:text-white'}`}
            >
              Confirmed Orders ({confirmedOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('awaiting')}
              className={`rounded-md px-3 py-1.5 transition ${tab === 'awaiting' ? 'bg-white text-emerald-900 shadow-sm' : 'text-white/80 hover:text-white'}`}
            >
              Ready to Confirm ({awaitingConfirm.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-400 disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {notice && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-900">
          <span className="flex items-center gap-2"><CheckCircle2 size={17} /> {notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-xs text-emerald-700 hover:underline">Dismiss</button>
        </div>
      )}

      {!loading && rows.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <PackageCheck className="mx-auto text-slate-400" size={36} />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            {tab === 'confirmed' ? 'No customer-confirmed orders yet' : 'No quoted RFQs awaiting confirmation'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {tab === 'confirmed'
              ? 'When a customer accepts a quote (or you confirm a quoted RFQ in "Ready to Confirm"), it will appear here to send to pickup and start the vehicle.'
              : 'Sent quotes awaiting customer confirmation will appear here.'}
          </p>
          {tab === 'confirmed' && awaitingConfirm.length > 0 && (
            <button
              type="button"
              onClick={() => setTab('awaiting')}
              className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              View {awaitingConfirm.length} Quote{awaitingConfirm.length === 1 ? '' : 's'} Ready to Confirm
            </button>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          {rows.map((rfq) => {
            const stage = getDispatchStage(rfq, dispatchMap);
            const stageIdx = DISPATCH_STAGES.findIndex((s) => s.id === stage);
            const stageInfo = DISPATCH_STAGES[stageIdx] || DISPATCH_STAGES[0];
            const origin = [rfq.origin_city, rfq.origin_state].filter(Boolean).join(', ') || rfq.origin_raw || 'Origin unavailable';
            const dest = [rfq.destination_city, rfq.destination_state].filter(Boolean).join(', ') || rfq.destination_raw || 'Destination unavailable';
            const material = rfq.commodity || rfq.item_transport || 'General Freight';

            return (
              <article key={rfq.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b bg-slate-50/70 p-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                        {rfq.customer_company || rfq.customer_name || 'Customer'}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tab === 'confirmed' ? stageBadge[stage] : 'bg-amber-100 text-amber-800 border-amber-200'}`}>
                        {tab === 'confirmed' ? stageInfo.label : 'Awaiting Confirmation'}
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      {origin} → {dest}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Customer: <b>{rfq.customer_name || '—'}</b> ({rfq.customer_email || 'No email'}) · RFQ ID: <span className="font-mono">{rfq.id}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Confirmed Quote</p>
                    <p className="text-2xl font-bold text-emerald-700">
                      {money(rfq.draft_quote_amount, rfq.quote_currency || 'USD')}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 p-5 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">Material / Commodity</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{material}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">Vehicle / Equipment</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{rfq.equipment_type || 'Dry Van'}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">Weight</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{rfq.weight_lbs ? `${Number(rfq.weight_lbs).toLocaleString()} lbs` : '—'}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">Pickup / Delivery Date</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{rfq.pickup_date || 'ASAP'} → {rfq.delivery_date || 'Scheduled'}</p>
                  </div>
                </div>

                {tab === 'confirmed' && (
                  <div className="border-t bg-slate-50/40 px-5 py-4">
                    <div className="grid gap-2 sm:grid-cols-4">
                      {DISPATCH_STAGES.map((step, idx) => {
                        const done = idx <= stageIdx;
                        return (
                          <div
                            key={step.id}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                              done
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-white text-slate-400'
                            }`}
                          >
                            <span className={`h-2 w-2 rounded-full ${done ? 'bg-emerald-600' : 'bg-slate-300'}`} />
                            {step.label}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5">
                  <div className="flex flex-wrap gap-2">
                    {tab === 'awaiting' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStage(rfq, 'CONFIRMED', 'Customer quote confirmed')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                      >
                        <CheckCircle2 size={14} /> Confirm Customer Order
                      </button>
                    )}
                    {tab === 'confirmed' && stage === 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStage(rfq, 'READY_FOR_PICKUP', `Sent vehicle to pickup location (${origin})`)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-700"
                      >
                        <Navigation size={14} /> Send to Pickup Location
                      </button>
                    )}
                    {tab === 'confirmed' && stage === 'READY_FOR_PICKUP' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStage(rfq, 'IN_TRANSIT', `Vehicle started · traveling ${material} to ${dest}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
                      >
                        <Play size={14} /> Start Vehicle &amp; Travel Material
                      </button>
                    )}
                    {tab === 'confirmed' && stage === 'IN_TRANSIT' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStage(rfq, 'DELIVERED', `Material delivered at ${dest}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-700"
                      >
                        <Truck size={14} /> Mark Material Delivered
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {tab === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => convertToLoad(rfq)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        <PackageCheck size={14} /> Convert to Load
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openRoute(rfq.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <MapPin size={14} /> Route Map
                    </button>
                    <button
                      type="button"
                      onClick={() => openQuote(rfq.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <FileText size={14} /> Quote Details
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
