import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { listRfqs } from '../../api';

const samples = [
  ['RFQ-DEMO-01', 'Los Angeles, CA', 'Chicago, IL', 'Dry van'],
  ['RFQ-DEMO-02', 'Seattle, WA', 'Portland, OR', 'Reefer'],
  ['RFQ-DEMO-03', 'Dallas, TX', 'Houston, TX', 'Flatbed'],
  ['RFQ-DEMO-04', 'Miami, FL', 'Atlanta, GA', 'Dry van'],
  ['RFQ-DEMO-05', 'New York, NY', 'Boston, MA', 'Reefer'],
  ['RFQ-DEMO-06', 'Denver, CO', 'Phoenix, AZ', 'Dry van'],
  ['RFQ-DEMO-07', 'Nashville, TN', 'Memphis, TN', 'Flatbed'],
  ['RFQ-DEMO-08', 'Minneapolis, MN', 'Omaha, NE', 'Dry van'],
].map(([id, destination, origin, equipment_type]) => ({ id, destination_city: destination.split(',')[0], destination_state: destination.split(', ')[1], origin_city: origin.split(',')[0], origin_state: origin.split(', ')[1], equipment_type, status: 'SAMPLE', _sample: true }));

const cityCoords = {
  'los angeles,ca':[34.0522,-118.2437], 'san francisco,ca':[37.7749,-122.4194], 'san diego,ca':[32.7157,-117.1611],
  'seattle,wa':[47.6062,-122.3321], 'portland,or':[45.5152,-122.6784], 'phoenix,az':[33.4484,-112.074],
  'denver,co':[39.7392,-104.9903], 'dallas,tx':[32.7767,-96.797], 'houston,tx':[29.7604,-95.3698],
  'chicago,il':[41.8781,-87.6298], 'minneapolis,mn':[44.9778,-93.265], 'kansas city,mo':[39.0997,-94.5786],
  'st. louis,mo':[38.627,-90.1994], 'atlanta,ga':[33.749,-84.388], 'miami,fl':[25.7617,-80.1918],
  'nashville,tn':[36.1627,-86.7816], 'memphis,tn':[35.1495,-90.049], 'new york,ny':[40.7128,-74.006],
  'boston,ma':[42.3601,-71.0589], 'philadelphia,pa':[39.9526,-75.1652], 'detroit,mi':[42.3314,-83.0458],
  'charlotte,nc':[35.2271,-80.8431], 'indianapolis,in':[39.7684,-86.1581], 'omaha,ne':[41.2565,-95.9345],
};
const stateCoords = { AL:[32.8067,-86.7911], AZ:[34.2744,-111.6602], AR:[34.8938,-92.4426], CA:[36.7783,-119.4179], CO:[39.5501,-105.7821], CT:[41.6032,-73.0877], DE:[38.9108,-75.5277], FL:[27.6648,-81.5158], GA:[32.1656,-82.9001], ID:[44.0682,-114.742], IL:[40.6331,-89.3985], IN:[40.2672,-86.1349], IA:[41.878,-93.0977], KS:[39.0119,-98.4842], KY:[37.8393,-84.27], LA:[30.9843,-91.9623], ME:[45.2538,-69.4455], MD:[39.0458,-76.6413], MA:[42.4072,-71.3824], MI:[44.3148,-85.6024], MN:[46.7296,-94.6859], MS:[32.3547,-89.3985], MO:[37.9643,-91.8318], MT:[46.8797,-110.3626], NE:[41.4925,-99.9018], NV:[38.8026,-116.4194], NH:[43.1939,-71.5724], NJ:[40.0583,-74.4057], NM:[34.5199,-105.8701], NY:[43.2994,-74.2179], NC:[35.7596,-79.0193], ND:[47.5515,-101.002], OH:[40.4173,-82.9071], OK:[35.0078,-97.0929], OR:[43.8041,-120.5542], PA:[41.2033,-77.1945], RI:[41.5801,-71.4774], SC:[33.8361,-81.1637], SD:[43.9695,-99.9018], TN:[35.5175,-86.5804], TX:[31.9686,-99.9018], UT:[39.321,-111.0937], VT:[44.5588,-72.5778], VA:[37.4316,-78.6569], WA:[47.7511,-120.7401], WV:[38.5976,-80.4549], WI:[43.7844,-88.7879], WY:[43.076,-107.2903], DC:[38.9072,-77.0369] };
const markerIcon = L.divIcon({ className:'', html:'<span style="display:grid;place-items:center;width:28px;height:28px;border:3px solid white;border-radius:50%;background:#dc2626;color:white;font:bold 12px sans-serif;box-shadow:0 2px 8px #0f172a66">D</span>', iconSize:[28,28], iconAnchor:[14,14] });
const pickupIcon = L.divIcon({ className:'', html:'<span style="display:grid;place-items:center;width:28px;height:28px;border:3px solid white;border-radius:50%;background:#2563eb;color:white;font:bold 12px sans-serif;box-shadow:0 2px 8px #0f172a66">P</span>', iconSize:[28,28], iconAnchor:[14,14] });

function MapView({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length) map.fitBounds(L.latLngBounds(points), { padding:[28,28], maxZoom:5 });
    const observer = new ResizeObserver(() => map.invalidateSize({pan:false}));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, points]);
  return null;
}

function city(rfq, side) {
  const prefix = side === 'destination' ? 'destination' : 'origin';
  return [rfq[`${prefix}_city`], rfq[`${prefix}_state`]].filter(Boolean).join(', ') || rfq[`${prefix}_raw`] || 'Location unavailable';
}

export default function FleetScene() {
  const [rfqs, setRfqs] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  useEffect(() => {
    let active = true;
    const load = () => listRfqs({ skip:0, limit:100, is_rfq:true }).then(page => {
      if (active) setRfqs(page?.items || []);
    }).catch(() => {});
    load();
    const timer = window.setInterval(load, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const markers = useMemo(() => {
    const source = rfqs.length ? rfqs : samples;
    return source.map((rfq, i) => {
      const label = city(rfq, 'destination');
      const key = label.toLowerCase().replace(/,\s+/g, ',');
      const originLabel = city(rfq, 'origin');
      const originKey = originLabel.toLowerCase().replace(/,\s+/g, ',');
      const getCoords = (side, name, lookupKey) => {
        const state = String(rfq[`${side}_state`] || '').toUpperCase();
        const rawLat = Number(rfq[`${side}_lat`] ?? rfq[`${side}_latitude`] ?? rfq[`${side === 'destination' ? 'delivery' : 'pickup'}_lat`] ?? rfq[`${side === 'destination' ? 'delivery' : 'pickup'}_latitude`]);
        const rawLon = Number(rfq[`${side}_lon`] ?? rfq[`${side}_lng`] ?? rfq[`${side}_longitude`] ?? rfq[`${side === 'destination' ? 'delivery' : 'pickup'}_lon`] ?? rfq[`${side === 'destination' ? 'delivery' : 'pickup'}_lng`] ?? rfq[`${side === 'destination' ? 'delivery' : 'pickup'}_longitude`]);
        if (Number.isFinite(rawLat) && Number.isFinite(rawLon) && rawLat !== 0 && rawLon !== 0) return [rawLat, rawLon];
        return cityCoords[lookupKey] || stateCoords[state] || null;
      };
      const destination = rfq._sample ? cityCoords[key] : getCoords('destination', label, key);
      const pickup = rfq._sample ? cityCoords[originKey] : getCoords('origin', originLabel, originKey);
      if (!destination && !pickup) return null;
      return { rfq, destination, pickup, label, originLabel, key:rfq.id || `${label}-${i}` };
    }).filter(Boolean);
  }, [rfqs]);
  const positions = markers.flatMap(marker => [marker.pickup, marker.destination].filter(Boolean));
  const selected = markers.find(marker => marker.key === selectedId);
  return <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4"><div><p className="text-xs font-bold tracking-widest text-blue-700">UNITED STATES · DELIVERY LOCATIONS</p><h2 className="mt-1 text-lg font-bold text-slate-900">RFQ Delivery Map</h2></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{markers.length} {rfqs.length ? 'RFQ' : 'sample'} locations · refreshes every 30 sec</span></header>
    <div className="h-[360px] w-full sm:h-[440px]" aria-label="Interactive map of RFQ delivery locations across the United States">
      <MapContainer center={[39.5,-98.35]} zoom={4} scrollWheelZoom className="h-full w-full">
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapView points={positions}/>
        {selected?.pickup && selected?.destination && <Polyline positions={[selected.pickup, selected.destination]} pathOptions={{color:'#2563eb',weight:4,opacity:.85,dashArray:'8 8'}}/>}
        {markers.map(({rfq,pickup,destination,label,originLabel,key})=><React.Fragment key={key}>
          {pickup && <Marker position={pickup} icon={pickupIcon} eventHandlers={{click:()=>setSelectedId(key)}}><Popup><strong>{rfq._sample?'Sample pickup':'RFQ pickup'}</strong><br/>{originLabel}<br/><br/><b>RFQ:</b> {rfq.id || '—'}<br/><b>Lane:</b> {originLabel} → {label}<br/><b>Equipment:</b> {rfq.equipment_type || '—'}<br/><b>Status:</b> {rfq.status || '—'}<br/><i>Click marker to show shipment route.</i></Popup></Marker>}
          {destination && <Marker position={destination} icon={markerIcon} eventHandlers={{click:()=>setSelectedId(key)}}><Popup><strong>{rfq._sample?'Sample delivery':'RFQ delivery'}</strong><br/>{label}<br/><br/><b>RFQ:</b> {rfq.id || '—'}<br/><b>Lane:</b> {originLabel} → {label}<br/><b>Equipment:</b> {rfq.equipment_type || '—'}<br/><b>Status:</b> {rfq.status || '—'}<br/><i>Click marker to show shipment route.</i></Popup></Marker>}
        </React.Fragment>)}
      </MapContainer>
    </div>
    <p className="border-t px-5 py-2 text-xs text-slate-500"><span className="font-semibold text-blue-700">P</span> Pickup · <span className="font-semibold text-red-600">D</span> Delivery · Click either shipment marker to draw its pickup-to-delivery route. {rfqs.length ? 'RFQ locations with coordinates or recognized US cities/states are shown.' : 'Demo shipment data is shown because the RFQ API has no available records.'}</p>
  </section>;
}
