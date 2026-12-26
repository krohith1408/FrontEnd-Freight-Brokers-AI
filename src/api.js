const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8002').replace(/\/$/, '');
export async function api(path, options = {}, protectedRequest = false) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const url = protectedRequest ? `/freight-api${path}` : `${API_BASE}${path}`;
  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    let detail = `${response.status} ${response.statusText}`;
    try { const body = await response.json(); detail = body.detail || detail; } catch {}
    throw new Error(detail);
  }
  if (response.status === 204) return null;
  const type = response.headers.get('content-type') || '';
  return type.includes('application/json') ? response.json() : response.blob();
}

export const listRfqs = (params = {}) => api(`/api/v1/rfq?${new URLSearchParams(params)}`, {}, true);
export const uploadRfq = (file) => { const body = new FormData(); body.append('file', file); return api('/api/v1/rfq/upload', {method:'POST', body}, true); };
export const getRfqDashboard = (params = {}) => api(`/api/v1/rfq/dashboard?${new URLSearchParams(params)}`, {}, true);
export const getRfq = (id) => api(`/api/v1/rfq/${encodeURIComponent(id)}`, {}, true);
export const downloadRfq = (id) => api(`/api/v1/rfq/${encodeURIComponent(id)}/download`, {}, true);
export const updateRfq = (id, data) => api(`/api/v1/rfq/${encodeURIComponent(id)}/quote`, { method: 'PUT', body: JSON.stringify(data) }, true);
export const getQuoteBreakdown = (id) => api(`/api/v1/rfq/${encodeURIComponent(id)}/quote-breakdown`, {}, true);
export const getQuotePreview = (id) => api(`/api/v1/rfq/${encodeURIComponent(id)}/quote-preview`, {}, true);
export const sendQuote = (id) => api(`/api/v1/rfq/${encodeURIComponent(id)}/send-quote`, { method: 'POST' }, true);
export const matchCarriers = (id) => api(`/api/v1/rfq/${encodeURIComponent(id)}/matched-carriers`, {}, true);
export const getCustomerHistory = (email, limit = 50) => api(`/api/v1/rfq/customer-history?${new URLSearchParams({email, limit})}`, {}, true);
export const syncEmail = (limit = 100) => api(`/api/email/sync?${new URLSearchParams({limit})}`, {method:'POST'}, true);
export const connectEmail = () => api('/api/email/connect', {method:'POST'}, true);
export const listEmails = (params = {}) => api(`/api/emails?${new URLSearchParams(params)}`, {}, true);
export const getEmail = (id) => api(`/api/emails/${encodeURIComponent(id)}`, {}, true);
export const getEmailAttachments = (id) => api(`/api/emails/${encodeURIComponent(id)}/attachments`, {}, true);
export const downloadAttachment = (id) => api(`/api/attachments/${encodeURIComponent(id)}/download`, {}, true);
export const calculateQuotation = (rfqId) => api(`/api/quotations/calculate/${encodeURIComponent(rfqId)}`, {method:'POST'}, true);
export const getQuotation = (id) => api(`/api/quotations/${encodeURIComponent(id)}`, {}, true);
export const getQuotationBreakdown = (id) => api(`/api/quotations/${encodeURIComponent(id)}/breakdown`, {}, true);
export const getRfqQuotations = (rfqId) => api(`/api/quotations/rfq/${encodeURIComponent(rfqId)}`, {}, true);
export const recalculateQuotation = (quotationId) => api(`/api/quotations/${encodeURIComponent(quotationId)}/recalculate`, {method:'POST'}, true);
export const reviewQuotation = (id, data) => api(`/api/quotations/${encodeURIComponent(id)}/review`, {method:'PATCH',body:JSON.stringify(data)}, true);
export const approveQuotation = (id) => api(`/api/quotations/${encodeURIComponent(id)}/approve`, {method:'POST'}, true);
export const sendQuotation = (id) => api(`/api/quotations/${encodeURIComponent(id)}/send`, {method:'POST'}, true);
export const retryFailedQuotations = () => api('/api/v1/quotations/retry-failed', { method: 'POST' }, true);

// 1. Load & Carrier Execution APIs (loads.py)
export const createLoadFromQuote = (quotationId) =>
  api(`/api/v1/loads/from-quote/${encodeURIComponent(quotationId)}`, { method: 'POST' }, true);
export const listLoads = (status) => {
  const qs = status && status !== 'All' ? `?${new URLSearchParams({ status })}` : '';
  return api(`/api/v1/loads${qs}`, {}, true);
};
export const createCarrier = (data) =>
  api('/api/v1/carriers', { method: 'POST', body: JSON.stringify(data) }, true);
export const listCarriers = () => api('/api/v1/carriers', {}, true);
export const verifyCarrierFmcsa = (carrierId, data) =>
  api(`/api/v1/carriers/${encodeURIComponent(carrierId)}/verify-fmcsa`, { method: 'POST', body: JSON.stringify(data) }, true);
export const updateLoadStatus = (loadId, data) =>
  api(`/api/v1/loads/${encodeURIComponent(loadId)}/status`, { method: 'PATCH', body: JSON.stringify(data) }, true);
export const getRateConfirmationPdf = (loadId) =>
  api(`/api/v1/loads/${encodeURIComponent(loadId)}/rate-confirmation.pdf`, {}, true);
export const uploadLoadPod = (loadId, file, deliveredWeightLbs, notes = '') => {
  const body = new FormData();
  body.append('file', file);
  if (deliveredWeightLbs !== undefined && deliveredWeightLbs !== '') {
    body.append('delivered_weight_lbs', String(deliveredWeightLbs));
  }
  if (notes) body.append('notes', notes);
  return api(`/api/v1/loads/${encodeURIComponent(loadId)}/pod`, { method: 'POST', body }, true);
};
export const getLoadTimeline = (loadId) =>
  api(`/api/v1/loads/${encodeURIComponent(loadId)}/timeline`, {}, true);
export const compareCarrierOffers = (loadId, offers) =>
  api(`/api/v1/loads/${encodeURIComponent(loadId)}/carrier-offers/compare`, { method: 'POST', body: JSON.stringify(offers) }, true);
export const reconcileLoadInvoice = (loadId, data) =>
  api(`/api/v1/loads/${encodeURIComponent(loadId)}/reconcile-invoice`, { method: 'POST', body: JSON.stringify(data) }, true);

// 2. Operations, Rates, Rules, Exceptions, Drafts, RBAC & Export (operations.py)
export const importRatesCsv = (file) => {
  const body = new FormData();
  body.append('file', file);
  return api('/api/v1/rates/import-csv', { method: 'POST', body }, true);
};
export const getRatesHistory = () => api('/api/v1/rates/history', {}, true);
export const saveCustomerRule = (data) =>
  api('/api/v1/customer-rules', { method: 'POST', body: JSON.stringify(data) }, true);
export const getCustomerRules = () => api('/api/v1/customer-rules', {}, true);
export const getExceptions = (followUpHours = 24) =>
  api(`/api/v1/exceptions?${new URLSearchParams({ follow_up_hours: followUpHours })}`, {}, true);
export const createCommDraft = (data) =>
  api('/api/v1/communications/draft', { method: 'POST', body: JSON.stringify(data) }, true);
export const approveSendCommDraft = (draftId) =>
  api(`/api/v1/communications/${encodeURIComponent(draftId)}/approve-send`, { method: 'POST' }, true);
export const setupAgency = (data) =>
  api('/api/v1/agency/setup', { method: 'POST', body: JSON.stringify(data) }, true);
export const listAgencyUsers = () => api('/api/v1/agency/users', {}, true);
export const inviteAgencyUser = (data, roleHeader = 'ADMIN') =>
  api('/api/v1/agency/users', { method: 'POST', headers: { 'X-User-Role': roleHeader }, body: JSON.stringify(data) }, true);
export const updateAgencyRetention = (retentionDays, roleHeader = 'ADMIN') =>
  api('/api/v1/agency/retention', { method: 'PATCH', headers: { 'X-User-Role': roleHeader }, body: JSON.stringify({ retention_days: Number(retentionDays) }) }, true);
export const exportQuotesCsvBlob = () => api('/api/v1/export/quotes.csv', {}, true);
export const exportLoadsCsvBlob = () => api('/api/v1/export/loads.csv', {}, true);
export const getLaneWinLossAnalytics = () => api('/api/v1/analytics/lane-win-loss', {}, true);

// 3. Commercial, Demo, ROI & Metering APIs (commercial.py)
export const runSyntheticDemo = () => api('/api/v1/demo/run-synthetic', { method: 'POST' }, true);
export const calculateRoi = (data) =>
  api('/api/v1/tools/roi-calculator', { method: 'POST', body: JSON.stringify(data) }, true);
export const getRfqChecklist = () => api('/api/v1/tools/rfq-checklist', {}, true);
export const getTrialTerms = () => api('/api/v1/trial-terms', {}, true);
export const submitLead = (data) =>
  api('/api/v1/leads', { method: 'POST', body: JSON.stringify(data) }, true);
export const createPilot = (data) =>
  api('/api/v1/pilots', { method: 'POST', body: JSON.stringify(data) }, true);
export const getUsageMetering = () => api('/api/v1/usage/metering', {}, true);
export const submitFeedback = (data) =>
  api('/api/v1/feedback', { method: 'POST', body: JSON.stringify(data) }, true);

export function displayStatus(status = '') {
  return status.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function lane(rfq) {
  return [rfq.origin_city, rfq.origin_state].filter(Boolean).join(', ') + ' → ' + [rfq.destination_city, rfq.destination_state].filter(Boolean).join(', ');
}
