import React, { useEffect, useMemo } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { toLeafletLatLng } from '../pages/routeUtils';

const markerIcon = (letter, color) => L.divIcon({
  className: '',
  html: `<span style="display:grid;place-items:center;width:34px;height:34px;border:3px solid white;border-radius:50%;background:${color};color:white;font:bold 14px sans-serif;box-shadow:0 2px 8px #0f172a55">${letter}</span>`,
  iconSize: [34, 34], iconAnchor: [17, 17],
});
const pickupIcon = markerIcon('P', '#15803d');
const deliveryIcon = markerIcon('D', '#b91c1c');

function FitRoute({ points, fitVersion }) {
  const map = useMap();
  useEffect(() => {
    if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 10 });
  }, [map, fitVersion]);
  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export default function RouteMap({ pickup, delivery, routeGeometry, fitVersion = 0 }) {
  const routePoints = routeGeometry?.type === 'LineString' && Array.isArray(routeGeometry.coordinates)
    ? routeGeometry.coordinates.map(toLeafletLatLng) : [];
  const pickupPoint = pickup ? [pickup.lat, pickup.lon] : null;
  const deliveryPoint = delivery ? [delivery.lat, delivery.lon] : null;
  const points = useMemo(() => [...routePoints, ...(pickupPoint ? [pickupPoint] : []), ...(deliveryPoint ? [deliveryPoint] : [])], [routeGeometry, pickup?.lat, pickup?.lon, delivery?.lat, delivery?.lon]);
  const center = pickupPoint || deliveryPoint || [0, 0];
  return <div className="h-[320px] w-full overflow-hidden rounded-xl border border-slate-200 sm:h-[440px]" aria-label="Map showing the freight route">
    <MapContainer center={center} zoom={5} scrollWheelZoom className="h-full w-full">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <FitRoute points={points} fitVersion={fitVersion} />
      {routePoints.length > 1 && <Polyline positions={routePoints} pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.85 }} />}
      {pickupPoint && <Marker position={pickupPoint} icon={pickupIcon}><Popup><strong>Pickup</strong><br />{pickup.label}<br />{pickup.lat}, {pickup.lon}</Popup></Marker>}
      {deliveryPoint && <Marker position={deliveryPoint} icon={deliveryIcon}><Popup><strong>Delivery</strong><br />{delivery.label}<br />{delivery.lat}, {delivery.lon}</Popup></Marker>}
    </MapContainer>
  </div>;
}
