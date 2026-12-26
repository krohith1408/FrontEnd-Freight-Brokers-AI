import { api } from './api';

export const geocodeAddress = (address) => api('/api/maps/geocode', {
  method: 'POST', body: JSON.stringify({ address }),
}, true);

export const calculateMapRoute = ({ pickup, delivery }) => api('/api/maps/route', {
  method: 'POST', body: JSON.stringify({
    pickup_lat: pickup.lat, pickup_lon: pickup.lon,
    delivery_lat: delivery.lat, delivery_lon: delivery.lon,
  }),
}, true);

export const getSavedRoute = (rfqId) => api(`/api/rfqs/${encodeURIComponent(rfqId)}/route`, {}, true);

export const saveRoute = (rfqId, payload) => api(`/api/rfqs/${encodeURIComponent(rfqId)}/route`, {
  method: 'POST', body: JSON.stringify(payload),
}, true);

export function validCoordinate(point) {
  return Boolean(point && Number.isFinite(Number(point.lat)) && Number(point.lat) >= -90 && Number(point.lat) <= 90
    && Number.isFinite(Number(point.lon)) && Number(point.lon) >= -180 && Number(point.lon) <= 180);
}

export function validRoute(route) {
  return Boolean(route && Number.isFinite(Number(route.distance_meters)) && Number(route.distance_meters) >= 0
    && Number.isFinite(Number(route.duration_seconds)) && Number(route.duration_seconds) >= 0
    && route.route_geometry?.type === 'LineString'
    && Array.isArray(route.route_geometry.coordinates) && route.route_geometry.coordinates.length >= 2
    && route.route_geometry.coordinates.every(([lon, lat]) => Number.isFinite(Number(lon)) && Number(lon) >= -180 && Number(lon) <= 180 && Number.isFinite(Number(lat)) && Number(lat) >= -90 && Number(lat) <= 90));
}
