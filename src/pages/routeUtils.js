export function toLeafletLatLng([longitude, latitude]) {
  return [latitude, longitude];
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours} hour${hours === 1 ? '' : 's'}` : '', remainder ? `${remainder} minute${remainder === 1 ? '' : 's'}` : '']
    .filter(Boolean).join(' ') || '0 minutes';
}

export function formatDistance(miles, kilometers) {
  if (!Number.isFinite(miles) || !Number.isFinite(kilometers)) return '—';
  return `${miles.toLocaleString(undefined, { maximumFractionDigits: 1 })} miles / ${kilometers.toLocaleString(undefined, { maximumFractionDigits: 1 })} km`;
}
