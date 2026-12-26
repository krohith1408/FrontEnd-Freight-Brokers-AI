import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import {
  RefreshCw,
  AlertCircle,
  ArrowRight,
  FileText,
  Send,
  Clock,
  DollarSign,
  Trophy,
  TrendingUp,
  Sparkles,
  Truck,
} from 'lucide-react';
import { getRfqDashboard, listRfqs } from '../api';
import {
  DISPATCH_STAGES,
  getDispatchStage,
  isCustomerConfirmedRfq,
  readDispatchMap,
} from '../utils/dispatchStore';

const palette = ['#2563EB', '#7C3AED', '#059669', '#D97706', '#E11D48', '#0891B2'];
const card = 'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md';
const money = (amount, currency = 'USD') =>
  amount == null
    ? '—'
    : new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

const kpiThemes = [
  { border: 'border-blue-200', bg: 'from-white via-blue-50/40 to-blue-100/50', bar: 'bg-blue-600', iconBg: 'bg-blue-100 text-blue-700', valueColor: 'text-blue-950', Icon: FileText },
  { border: 'border-emerald-200', bg: 'from-white via-emerald-50/40 to-emerald-100/50', bar: 'bg-emerald-600', iconBg: 'bg-emerald-100 text-emerald-700', valueColor: 'text-emerald-950', Icon: Send },
  { border: 'border-amber-200', bg: 'from-white via-amber-50/40 to-amber-100/50', bar: 'bg-amber-500', iconBg: 'bg-amber-100 text-amber-700', valueColor: 'text-amber-950', Icon: Clock },
  { border: 'border-violet-200', bg: 'from-white via-violet-50/40 to-violet-100/50', bar: 'bg-violet-600', iconBg: 'bg-violet-100 text-violet-700', valueColor: 'text-violet-950', Icon: DollarSign },
  { border: 'border-cyan-200', bg: 'from-white via-cyan-50/40 to-cyan-100/50', bar: 'bg-cyan-600', iconBg: 'bg-cyan-100 text-cyan-700', valueColor: 'text-cyan-950', Icon: Trophy },
  { border: 'border-rose-200', bg: 'from-white via-rose-50/40 to-rose-100/50', bar: 'bg-rose-600', iconBg: 'bg-rose-100 text-rose-700', valueColor: 'text-rose-950', Icon: TrendingUp },
  { border: 'border-indigo-200', bg: 'from-white via-indigo-50/40 to-indigo-100/50', bar: 'bg-indigo-600', iconBg: 'bg-indigo-100 text-indigo-700', valueColor: 'text-indigo-950', Icon: Sparkles },
  { border: 'border-teal-200', bg: 'from-white via-teal-50/40 to-teal-100/50', bar: 'bg-teal-600', iconBg: 'bg-teal-100 text-teal-700', valueColor: 'text-teal-950', Icon: Truck },
];

const statusBadgeClass = (status) => {
  const s = String(status || '').toUpperCase();
  if (s.includes('WON') || s.includes('QUOTED') || s.includes('SENT')) return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  if (s.includes('PENDING') || s.includes('REVIEW') || s.includes('NEW')) return 'bg-amber-100 text-amber-800 border-amber-200';
  if (s.includes('LOST') || s.includes('ERROR') || s.includes('REJECT')) return 'bg-rose-100 text-rose-800 border-rose-200';
  return 'bg-blue-100 text-blue-800 border-blue-200';
};

function ChartCard({ title, accent = 'bg-blue-600', children, empty }) {
  return (
    <section className={`${card} relative overflow-hidden`}>
      <div className={`absolute inset-x-0 top-0 h-1 ${accent}`} />
      <h2 className="mb-4 font-semibold text-slate-900">{title}</h2>
      {empty ? (
        <p className="grid h-56 place-items-center text-sm text-slate-500">No data returned for this period.</p>
      ) : (
        children
      )}
    </section>
  );
}

function Kpi({ label, value, hint, theme }) {
  const { border, bg, bar, iconBg, valueColor, Icon } = theme;
  return (
    <article className={`relative min-h-32 overflow-hidden rounded-2xl border ${border} bg-gradient-to-br ${bg} p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md`}>
      <div className={`absolute inset-x-0 top-0 h-1.5 ${bar}`} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${iconBg}`}>
          <Icon size={16} />
        </span>
      </div>
      <p className={`mt-2 text-3xl font-bold ${valueColor}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </article>
  );
}

export default function Dashboard({ onNavigate }) {
  const [period, setPeriod] = useState('day');
  const [source, setSource] = useState('All');
  const [metrics, setMetrics] = useState(null);
  const [rfqPage, setRfqPage] = useState(null);
  const [confirmedRfqs, setConfirmedRfqs] = useState([]);
  const [dispatchMap, setDispatchMap] = useState(() => readDispatchMap());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const end = new Date();
        const start = new Date(end);
        if (period === 'day') start.setDate(start.getDate() - 29);
        else if (period === 'month') start.setMonth(start.getMonth() - 11, 1);
        else start.setFullYear(start.getFullYear() - 4, 0, 1);
        const params = { period, date_from: start.toISOString().slice(0, 10), date_to: end.toISOString().slice(0, 10) };
        if (source !== 'All') params.source_type = source;
        const rfqParams = { skip: 0, limit: 100, is_rfq: true };
        if (source !== 'All') rfqParams.source_type = source;
        const [summary, recent] = await Promise.all([getRfqDashboard(params), listRfqs(rfqParams)]);
        const currentDispatch = readDispatchMap();
        setDispatchMap(currentDispatch);
        setMetrics(summary);
        setRfqPage({ ...recent, items: (recent?.items || []).slice(0, 8) });
        setConfirmedRfqs((recent?.items || []).filter((item) => isCustomerConfirmedRfq(item, currentDispatch)));
      } catch (e) {
        setError(e.message || 'Unable to load dashboard data.');
        setMetrics(null);
        setRfqPage(null);
        setConfirmedRfqs([]);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [period, source],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(true), 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  const summary = metrics?.summary || {};
  const statuses = metrics?.status_counts || {};
  const trend = (metrics?.time_series || []).map((x) => ({
    ...x,
    total: x.total ?? x.rfqs_received ?? null,
    quote_amount_total: x.quote_amount_total ?? null,
  }));
  const lanes = (metrics?.profitable_lanes || metrics?.top_lanes || []).map((x) => ({
    ...x,
    count: x.count ?? x.loads_count ?? null,
    lane: x.lane,
  }));
  const equipment = metrics?.equipment_demand || metrics?.transport_types || [];
  const rfqCount = summary.total_rfqs ?? metrics?.total_rfqs;
  const pending = summary.pending_quotes ?? statuses.PENDING_REVIEW ?? statuses.NEW ?? null;
  const quoted = summary.quotes_sent ?? statuses.QUOTED ?? null;

  const kpis = [
    ['RFQs in selected period', rfqCount ?? '—', metrics?.filters ? `${metrics.filters.date_from} – ${metrics.filters.date_to}` : ''],
    ['Quotes sent', quoted ?? '—', 'Successfully sent quotes'],
    ['Pending review', pending ?? '—', 'Awaiting broker action'],
    ['Average quoted amount', money(metrics?.quotes?.quote_amount_average, metrics?.quotes?.currency), 'Based on priced RFQs'],
    ['Win rate', summary.win_rate_percent == null ? '—' : `${Number(summary.win_rate_percent).toFixed(1)}%`, 'Resolved won / lost quotes'],
    ['Average margin', money(summary.average_margin_amount, metrics?.quotes?.currency), 'Sent quotes with cost data'],
    ['AI extraction accuracy', summary.ai_accuracy_percent == null ? '—' : `${Number(summary.ai_accuracy_percent).toFixed(1)}%`, 'Based on persisted extraction evaluations'],
    ['Active loads', summary.active_loads ?? '—', 'Tendered, in transit, or exception'],
  ];

  const quoteOutcome = (metrics?.quote_outcomes || []).map((x, i) => ({
    name: x.name,
    value: x.count ?? x.value ?? 0,
    color: palette[i % palette.length],
  }));
  const statusOutcome = Object.entries(statuses).map(([name, value], i) => ({
    name: name.replaceAll('_', ' '),
    value,
    color: palette[i % palette.length],
  }));
  const statusData = useMemo(() => (quoteOutcome.length ? quoteOutcome : statusOutcome), [metrics]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 p-5 text-white shadow-md">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">Backend-connected operations overview</p>
          <h1 className="mt-1 text-2xl font-bold">Freight Operations Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Date range"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm text-white backdrop-blur-sm focus:outline-none"
          >
            <option value="day" className="text-slate-900">Daily buckets · 30 days</option>
            <option value="month" className="text-slate-900">Monthly buckets</option>
            <option value="year" className="text-slate-900">Yearly buckets</option>
          </select>
          <select
            aria-label="RFQ source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm text-white backdrop-blur-sm focus:outline-none"
          >
            <option value="All" className="text-slate-900">All sources</option>
            <option value="SHARED_INBOX" className="text-slate-900">Shared inbox</option>
            <option value="MANUAL_UPLOAD" className="text-slate-900">Manual upload</option>
          </select>
          <button
            disabled={loading}
            onClick={() => load()}
            className="flex items-center gap-2 rounded-lg bg-blue-500 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-400 disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={18} />
          <div>
            <b>Dashboard API unavailable</b>
            <p>{error}</p>
            <p className="mt-1">Check the API URL, API key, and backend CORS configuration.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {kpis.map(([label, value, hint], idx) => (
          <Kpi key={label} label={label} value={loading ? '…' : value} hint={hint} theme={kpiThemes[idx % kpiThemes.length]} />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <ChartCard title="RFQ volume & quoted amount by period" accent="bg-gradient-to-r from-blue-600 to-violet-600" empty={!trend.length}>
            <div className="h-64">
              <ResponsiveContainer>
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis yAxisId="count" allowDecimals={false} tick={{ fill: '#2563EB' }} />
                  <YAxis yAxisId="amount" orientation="right" tick={{ fill: '#7C3AED' }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#cbd5e1' }} />
                  <Line yAxisId="count" dataKey="total" name="RFQs" stroke="#2563EB" strokeWidth={3} dot={{ r: 4, fill: '#2563EB' }} />
                  <Line yAxisId="amount" dataKey="quote_amount_total" name="Quoted total (USD)" stroke="#7C3AED" strokeWidth={2.5} dot={{ r: 3, fill: '#7C3AED' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>

        <ChartCard title="RFQ workflow status" accent="bg-gradient-to-r from-emerald-500 to-cyan-500" empty={!statusData.length}>
          <div className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={60} outerRadius={92} paddingAngle={4}>
                  {statusData.map((x) => (
                    <Cell key={x.name} fill={x.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#cbd5e1' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-2 text-xs">
            {statusData.map((x) => (
              <span key={x.name} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: x.color }} />
                {x.name}: <b>{x.value}</b>
              </span>
            ))}
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <ChartCard title="Top lanes by RFQ volume" accent="bg-gradient-to-r from-blue-600 to-cyan-500" empty={!lanes.length}>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={lanes} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="lane" width={150} tick={{ fontSize: 10, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#cbd5e1' }} />
                <Bar dataKey="count" name="RFQs" radius={[0, 6, 6, 0]}>
                  {lanes.map((_, i) => (
                    <Cell key={i} fill={palette[i % palette.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Equipment demand" accent="bg-gradient-to-r from-violet-600 to-rose-500" empty={!equipment.length}>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={equipment}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#cbd5e1' }} />
                <Bar dataKey="count" name="RFQs" radius={[6, 6, 0, 0]}>
                  {equipment.map((_, i) => (
                    <Cell key={i} fill={palette[(i + 1) % palette.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <section className={`${card} overflow-hidden p-0`}>
        <div className="flex items-center justify-between border-b bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 p-5">
          <div>
            <h2 className="font-semibold text-slate-900">Customer-Confirmed Quotes ({confirmedRfqs.length})</h2>
            <p className="text-xs text-slate-500">Confirmed orders ready for pickup, vehicle start, and material travel</p>
          </div>
          <button
            onClick={() => onNavigate('confirmed-orders')}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            Open Confirmed Orders <ArrowRight size={14} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                {['Company', 'Customer', 'Material', 'Lane', 'Confirmed Quote', 'Dispatch Stage'].map((x) => (
                  <th key={x} className="p-3.5">{x}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {confirmedRfqs.map((r) => {
                const stageId = getDispatchStage(r, dispatchMap);
                const stageLabel = DISPATCH_STAGES.find((s) => s.id === stageId)?.label || 'Order Confirmed';
                return (
                  <tr key={r.id} className="transition-colors hover:bg-emerald-50/40">
                    <td className="p-3.5 font-semibold text-emerald-800">{r.customer_company || r.customer_name || 'Customer'}</td>
                    <td className="p-3.5 font-medium text-slate-800">{r.customer_name || '—'}</td>
                    <td className="p-3.5 text-slate-700">{r.commodity || r.item_transport || 'General Freight'}</td>
                    <td className="p-3.5 text-slate-700">
                      {[r.origin_city, r.origin_state].filter(Boolean).join(', ') || '—'} → {[r.destination_city, r.destination_state].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="p-3.5 font-bold text-emerald-700">{money(r.draft_quote_amount, r.quote_currency || 'USD')}</td>
                    <td className="p-3.5">
                      <span className="rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {stageLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!loading && !confirmedRfqs.length && (
                <tr>
                  <td colSpan="6" className="p-6 text-center text-slate-500">
                    No customer-confirmed quotes yet. Open <b>Confirmed Orders</b> to confirm quoted RFQs and dispatch vehicles.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${card} overflow-hidden p-0`}>
        <div className="flex items-center justify-between border-b bg-gradient-to-r from-blue-50 via-indigo-50 to-violet-50 p-5">
          <div>
            <h2 className="font-semibold text-slate-900">Recent RFQs</h2>
            <p className="text-xs text-slate-500">Loaded from GET /api/v1/rfq</p>
          </div>
          <button
            onClick={() => onNavigate('inbox')}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            Open inbox <ArrowRight size={14} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                {['Company', 'Customer', 'Lane', 'Equipment', 'Status', 'Quote'].map((x) => (
                  <th key={x} className="p-3.5">{x}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(rfqPage?.items || []).map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-blue-50/40">
                  <td className="p-3.5 font-semibold text-blue-700">{r.customer_company || r.customer_name || 'Unknown company'}</td>
                  <td className="p-3.5 font-medium text-slate-800">{r.customer_name || '—'}</td>
                  <td className="p-3.5 text-slate-700">
                    {[r.origin_city, r.origin_state].filter(Boolean).join(', ') || '—'} → {[r.destination_city, r.destination_state].filter(Boolean).join(', ') || '—'}
                  </td>
                  <td className="p-3.5">
                    <span className="rounded-md bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700">
                      {r.equipment_type || '—'}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(r.status)}`}>
                      {(r.status || 'Unknown').replaceAll('_', ' ')}
                    </span>
                  </td>
                  <td className="p-3.5 font-semibold text-emerald-700">{money(r.draft_quote_amount, r.quote_currency || 'USD')}</td>
                </tr>
              ))}
              {!loading && !(rfqPage?.items || []).length && (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-slate-500">No RFQs found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-slate-400">
        Response time: {summary.average_response_time_minutes == null ? 'unavailable from API' : `${Number(summary.average_response_time_minutes).toFixed(1)} min`}. Values follow backend data availability.
      </p>
    </div>
  );
}
