import React from 'react';
import { Check, Circle, Mail, PackageCheck, Calculator, Inbox } from 'lucide-react';
import { displayStatus } from '../../api';

const responseLabels = {
  NOT_SENT: 'Not sent',
  AWAITING_REPLY: 'Awaiting customer reply',
  REPLY_RECEIVED: 'Reply received · needs review',
  ACCEPTED: 'Approved by customer',
  DECLINED: 'Declined by customer',
};

export function responseStatusLabel(status) {
  const normalized = String(status || '').toUpperCase();
  return responseLabels[normalized] || (status ? displayStatus(normalized) : 'Unavailable');
}

export function quotationRecords(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.quotations)) return payload.quotations;
  if (payload?.quotation && typeof payload.quotation === 'object') return [payload.quotation];
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.versions)) return payload.versions;
  return payload ? [payload] : [];
}

export function latestQuotation(payload) {
  const rows = quotationRecords(payload);
  return rows.slice().sort((a, b) => new Date(b.created_at || b.updated_at || 0) - new Date(a.created_at || a.updated_at || 0))[0] || null;
}

export function quotationData(quotation) {
  return quotation?.result || quotation?.calculation_result || quotation?.quote_breakdown || quotation?.breakdown || quotation || {};
}

export function quoteTotal(quotation) {
  const data = quotationData(quotation);
  const candidates = [data?.pricing?.quote_amount, data?.pricing?.recommended_quote, data?.pricing?.recommended_customer_total, data?.recommended_amount, data?.recommended_customer_total, data?.recommended_total, data?.customer_total, quotation?.recommended_amount, quotation?.recommended_customer_total, quotation?.recommended_total, quotation?.customer_total, quotation?.quote_amount, quotation?.total_quote_amount, quotation?.total_amount, quotation?.draft_quote_amount];
  return candidates.find(value => value !== null && value !== undefined && value !== '') ?? null;
}

export function hasQuoteDelivery(rfq, quotation) {
  const response = String(rfq?.customer_response_status || '').toUpperCase();
  if (response && response !== 'NOT_SENT') return true;
  const delivery = String(rfq?.email_delivery_status || rfq?.delivery_status || quotation?.email_delivery_status || quotation?.delivery_status || '').toUpperCase();
  if (['SENT', 'DELIVERED', 'SUCCESS', 'SENT_SUCCESSFULLY'].includes(delivery)) return true;
  if (['SENT', 'DELIVERED'].includes(String(quotation?.status || '').toUpperCase())) return true;
  return Boolean(rfq?.quote_sent_at || rfq?.email_sent_at || quotation?.sent_at || quotation?.email_sent_at);
}

const pricingBlockers = new Set([
  'exact_master_lane_rate',
  'master_lane_fuel_cost',
  'master_lane_carrier_cost',
  'complete_verified_lane_pricing',
  'recommended_quote',
  'supported_equipment_type',
  'auto_pricing_supported_equipment',
  'pricing_rule_for_special_requirements',
]);

function canonicalIssue(issue) {
  const value = String(issue).trim().toLowerCase().replaceAll(' ', '_');
  const aliases = {
    'pickup_date': 'pickup_date',
    'valid_customer_email': 'customer_email',
    'customer_phone_at_least_7_digits': 'customer_phone',
    'weight_greater_than_zero': 'weight_lbs',
    'origin_zip_or_city_and_state': 'origin',
    'delivery_zip_or_city_and_state': 'destination',
  };
  if (aliases[value]) return aliases[value];
  return value;
}

function issueLabel(issue) {
  const labels = {
    pickup_date: 'Pickup date',
    customer_email: 'Valid customer email',
    customer_phone: 'Customer phone',
    origin: 'Origin ZIP or city and state',
    destination: 'Delivery ZIP or city and state',
    weight_lbs: 'Weight greater than zero',
    commodity: 'Commodity',
    equipment_type: 'Equipment type',
    exact_master_lane_rate: 'Exact master lane rate',
    master_lane_fuel_cost: 'Master lane fuel price and cost',
    master_lane_carrier_cost: 'Master lane carrier cost',
    complete_verified_lane_pricing: 'Complete verified lane pricing',
    recommended_quote: 'Calculated customer quote total',
    supported_equipment_type: 'Supported equipment type',
    auto_pricing_supported_equipment: 'Equipment pricing rule',
    pricing_rule_for_special_requirements: 'Pricing rule for special requirements',
  };
  const key = canonicalIssue(issue);
  return labels[key] || key.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

export default function RfqWorkflow({ rfq, quotation, compact = false }) {
  const status = String(rfq?.status || rfq?.workflow_status || quotation?.status || '').toUpperCase();
  const data = quotationData(quotation);
  const automatic = data?.automatic_workflow || {};
  const missing = [...new Set([
    ...(Array.isArray(rfq?.missing_fields) ? rfq.missing_fields : []),
    ...(Array.isArray(rfq?.missing_required_fields) ? rfq.missing_required_fields : []),
    ...(Array.isArray(data?.data_quality?.missing_inputs) ? data.data_quality.missing_inputs : []),
    ...(Array.isArray(automatic?.mandatory_missing_fields) ? automatic.mandatory_missing_fields : []),
  ].map(canonicalIssue).filter(issue => issue !== 'pickup_date' && issue !== 'pickup'))];
  const missingFields = missing.filter(issue => !pricingBlockers.has(issue));
  const missingPricing = missing.filter(issue => pricingBlockers.has(issue));
  const complete = missing.length === 0 && Boolean(quoteTotal(quotation));
  const delivered = hasQuoteDelivery(rfq, quotation);
  const response = String(rfq?.customer_response_status || '').toUpperCase();
  const replyReceived = ['REPLY_RECEIVED', 'ACCEPTED', 'DECLINED'].includes(response);
  const steps = [
    { label: 'RFQ received', Icon: Inbox, done: true },
    { label: complete ? 'Quote calculated' : 'Calculate quote', Icon: Calculator, done: complete, pending: !complete && !missing.length },
    { label: 'Quote emailed', Icon: Mail, done: delivered },
    { label: replyReceived ? 'Customer replied' : 'Awaiting confirmation', Icon: PackageCheck, done: replyReceived, pending: delivered && !replyReceived },
  ];
  return <section className="rounded-xl border bg-white p-4" aria-label="RFQ quote workflow">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Quote workflow</h3><div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-slate-100 px-2.5 py-1">Workflow: {displayStatus(status || 'UNKNOWN')}</span><span className={`rounded-full px-2.5 py-1 ${replyReceived ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>Customer: {responseStatusLabel(rfq?.customer_response_status)}</span></div></div>
    <ol className={`grid ${compact ? 'grid-cols-2 gap-2 sm:grid-cols-4' : 'grid-cols-1 gap-2 sm:grid-cols-4'}`}>
      {steps.map(({ label, Icon, done, pending }, index) => <li key={label} className={`flex items-center gap-2 rounded-lg px-2 py-2 text-xs ${done ? 'bg-emerald-50 text-emerald-800' : pending ? 'bg-blue-50 text-blue-800' : 'bg-slate-50 text-slate-500'}`}>
        {done ? <Check size={15} aria-hidden="true"/> : <Icon size={15} aria-hidden="true"/>}<span><span className="mr-1 font-semibold">{index + 1}.</span>{label}</span>{!done && !pending && <Circle size={7} className="ml-auto" aria-hidden="true"/>}
      </li>)}
    </ol>
    {missingFields.length > 0 && <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950"><b>Broker action needed:</b><ul className="mt-1 list-inside list-disc">{missingFields.map(issue => <li key={issue}>{issueLabel(issue)}</li>)}</ul></div>}
    {missingPricing.length > 0 && <div className="mt-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-950"><b>Master pricing unavailable:</b><ul className="mt-1 list-inside list-disc">{missingPricing.map(issue => <li key={issue}>{issueLabel(issue)}</li>)}</ul><p className="mt-1">No email will be sent until the backend finds complete verified pricing for this lane. Do not enter estimated prices here.</p></div>}
  </section>;
}
