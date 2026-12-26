const STORAGE_KEY = 'freightiq_confirmed_dispatch_v1';

export const DISPATCH_STAGES = [
  { id: 'CONFIRMED', label: 'Order Confirmed', short: 'Confirmed' },
  { id: 'READY_FOR_PICKUP', label: 'Ready for Pickup', short: 'Ready for Pickup' },
  { id: 'IN_TRANSIT', label: 'Vehicle Started · Traveling Material', short: 'In Transit' },
  { id: 'DELIVERED', label: 'Material Delivered', short: 'Delivered' },
];

export function readDispatchMap() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function writeDispatchEntry(rfqId, patch) {
  const current = readDispatchMap();
  const prev = current[rfqId] || {};
  const next = {
    ...current,
    [rfqId]: {
      ...prev,
      ...patch,
      updatedAt: new Date().toISOString(),
    },
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function isCustomerConfirmedRfq(rfq, dispatchMap = {}) {
  if (!rfq) return false;
  if (dispatchMap[rfq.id]?.confirmed) return true;
  const response = String(rfq.customer_response_status || '').toUpperCase();
  const status = String(rfq.status || rfq.workflow_status || '').toUpperCase();
  if (['ACCEPTED', 'CONFIRMED', 'APPROVED_BY_CUSTOMER'].includes(response)) return true;
  if (['CONFIRMED', 'ACCEPTED', 'WON', 'BOOKED', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED'].includes(status)) return true;
  return false;
}

export function isReplyReadyToConfirm(rfq, dispatchMap = {}) {
  if (!rfq || isCustomerConfirmedRfq(rfq, dispatchMap)) return false;
  const response = String(rfq.customer_response_status || '').toUpperCase();
  const status = String(rfq.status || rfq.workflow_status || '').toUpperCase();
  return ['REPLY_RECEIVED', 'AWAITING_REPLY'].includes(response) || status === 'QUOTED';
}

export function getDispatchStage(rfq, dispatchMap = {}) {
  const saved = dispatchMap[rfq?.id]?.stage;
  if (saved && DISPATCH_STAGES.some((s) => s.id === saved)) return saved;
  const status = String(rfq?.status || '').toUpperCase();
  if (status === 'DELIVERED') return 'DELIVERED';
  if (status === 'IN_TRANSIT') return 'IN_TRANSIT';
  if (status === 'DISPATCHED') return 'READY_FOR_PICKUP';
  return 'CONFIRMED';
}

const RULES_KEY = 'freightiq_broker_rules_v1';
const RATES_KEY = 'freightiq_imported_rates_v1';

export function readBrokerRules() {
  try {
    const raw = window.localStorage.getItem(RULES_KEY);
    return raw ? { minMarginPct: 10, quoteExpiryDays: 7, followUpHours: 24, brokerSignature: 'FreightIQ Dispatch Team', ...JSON.parse(raw) } : { minMarginPct: 10, quoteExpiryDays: 7, followUpHours: 24, brokerSignature: 'FreightIQ Dispatch Team' };
  } catch {
    return { minMarginPct: 10, quoteExpiryDays: 7, followUpHours: 24, brokerSignature: 'FreightIQ Dispatch Team' };
  }
}

export function writeBrokerRules(patch) {
  const next = { ...readBrokerRules(), ...patch };
  try { window.localStorage.setItem(RULES_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function readImportedRates() {
  try {
    const raw = window.localStorage.getItem(RATES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function writeImportedRates(rows) {
  try { window.localStorage.setItem(RATES_KEY, JSON.stringify(rows)); } catch {}
  return rows;
}

export function downloadCsv(filename, headers, rows) {
  const escape = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

