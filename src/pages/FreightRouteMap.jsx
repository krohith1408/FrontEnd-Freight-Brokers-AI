import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, LoaderCircle, MapPinned, Route as RouteIcon } from 'lucide-react';
import { api } from '../api';
import RouteMap from '../components/RouteMap';
import { formatDistance, formatDuration } from './routeUtils';

export default function FreightRouteMap({ rfqId, onBack }) {
  const [pickupAddress, setPickupAddress] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [pickup, setPickup] = useState(null);
  const [delivery, setDelivery] = useState(null);
  const [route, setRoute] = useState(null);
  const [calculatedAt, setCalculatedAt] = useState(null);
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api(`/api/rfqs/${encodeURIComponent(rfqId)}/route`, {}, true)
      .then((data) => {
        if (!active || !data) return;
        const p = data.pickup || data.pickup_location;
        const d = data.delivery || data.delivery_location;
        if (p && d && data.route_geometry) {
          setPickup(p); setDelivery(d); setPickupAddress(p.label || ''); setDeliveryAddress(d.label || '');
          setRoute(data); setCalculatedAt(data.calculated_at || null); setSaved(true);
        }
      }).catch(() => {});
    return () => { active = false; };
  }, [rfqId]);

  const calculate = async (event) => {
    event.preventDefault(); setCalculating(true); setError(''); setNotice(''); setSaved(false);
    try {
      const p = await api('/api/maps/geocode', { method: 'POST', body: JSON.stringify({ address: pickupAddress.trim() }) }, true)
        .catch(() => { throw new Error('Pickup address could not be found.'); });
      if (!p || !Number.isFinite(Number(p.lat)) || !Number.isFinite(Number(p.lon))) throw new Error('Pickup address could not be found.');
      const d = await api('/api/maps/geocode', { method: 'POST', body: JSON.stringify({ address: deliveryAddress.trim() }) }, true)
        .catch(() => { throw new Error('Delivery address could not be found.'); });
      if (!d || !Number.isFinite(Number(d.lat)) || !Number.isFinite(Number(d.lon))) throw new Error('Delivery address could not be found.');
      const result = await api('/api/maps/route', { method: 'POST', body: JSON.stringify({ pickup: { lat: Number(p.lat), lon: Number(p.lon) }, delivery: { lat: Number(d.lat), lon: Number(d.lon) } }) }, true)
        .catch(() => { throw new Error('Route could not be calculated. Please check the addresses.'); });
      if (!result?.route_geometry?.coordinates?.length || !Number.isFinite(Number(result.distance_miles)) || !Number.isFinite(Number(result.distance_km)) || !Number.isFinite(Number(result.duration_seconds))) throw new Error('Route could not be calculated. Please check the addresses.');
      setPickup({ ...p, lat: Number(p.lat), lon: Number(p.lon) }); setDelivery({ ...d, lat: Number(d.lat), lon: Number(d.lon) });
      setPickupAddress(p.label || pickupAddress.trim()); setDeliveryAddress(d.label || deliveryAddress.trim());
      setRoute(result); setCalculatedAt(new Date().toISOString());
    } catch (e) { setError(e.message || 'Route could not be calculated. Please check the addresses.'); setRoute(null); }
    finally { setCalculating(false); }
  };

  const save = async () => {
    if (!route || !pickup || !delivery) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await api(`/api/rfqs/${encodeURIComponent(rfqId)}/route`, { method: 'POST', body: JSON.stringify({
        pickup_coordinates: { lat: pickup.lat, lon: pickup.lon }, delivery_coordinates: { lat: delivery.lat, lon: delivery.lon },
        distance_meters: route.distance_meters, distance_miles: route.distance_miles, distance_km: route.distance_km,
        duration_seconds: route.duration_seconds, duration_minutes: route.duration_minutes,
        route_geometry: route.route_geometry, calculated_at: calculatedAt,
      }) }, true);
      setSaved(true); setNotice('Route saved successfully.');
    } catch (e) { setError(e.message || 'Could not save this route. Please try again.'); }
    finally { setSaving(false); }
  };

  return <section className="mx-auto max-w-6xl space-y-5 pb-8">
    <header className="flex flex-wrap items-center gap-3"><button onClick={onBack} className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50" aria-label="Back to RFQ"><ArrowLeft size={18}/></button><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><MapPinned size={20}/></div><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">RFQ {rfqId}</p><h1 className="text-2xl font-bold text-slate-900">Freight Route Map</h1></div></header>
    <form onSubmit={calculate} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
      <label className="text-sm font-medium text-slate-700">Pickup address<input required value={pickupAddress} onChange={e=>setPickupAddress(e.target.value)} placeholder="Enter pickup address" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
      <label className="text-sm font-medium text-slate-700">Delivery address<input required value={deliveryAddress} onChange={e=>setDeliveryAddress(e.target.value)} placeholder="Enter delivery address" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
      <div className="md:col-span-2"><button disabled={calculating||saving} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">{calculating?<LoaderCircle className="animate-spin" size={17}/>:<RouteIcon size={17}/ >}{calculating?'Calculating route…':'Calculate Route'}</button></div>
    </form>
    {error&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice&&<p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={17}/>{notice}</p>}
    {route&&pickup&&delivery&&<div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <RouteMap pickup={pickup} delivery={delivery} routeGeometry={route.route_geometry}/>
      <div className="grid gap-4 sm:grid-cols-2"><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Pickup</p><p className="mt-1 text-sm text-slate-800">{pickup.label||pickupAddress}</p></div><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Delivery</p><p className="mt-1 text-sm text-slate-800">{delivery.label||deliveryAddress}</p></div></div>
      <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border p-4"><p className="text-xs text-slate-500">Distance</p><p className="mt-1 font-semibold text-slate-900">{formatDistance(Number(route.distance_miles),Number(route.distance_km))}</p></div><div className="rounded-xl border p-4"><p className="text-xs text-slate-500">Estimated driving time</p><p className="mt-1 font-semibold text-slate-900">{formatDuration(Number(route.duration_seconds))}</p></div><div className="rounded-xl border p-4"><p className="text-xs text-slate-500">Route calculated</p><p className="mt-1 font-semibold text-slate-900">{calculatedAt?new Date(calculatedAt).toLocaleString():'—'}</p></div></div>
      <button type="button" onClick={save} disabled={saving||calculating||saved} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60">{saving&&<LoaderCircle className="animate-spin" size={17}/ >}{saved?'Route saved':saving?'Saving route…':'Save Route'}</button>
    </div>}
  </section>;
}
