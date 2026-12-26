import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, LoaderCircle, MapPinned, RotateCw, Save, Search } from 'lucide-react';
import RouteMap from './RouteMap';
import { calculateMapRoute, geocodeAddress, getSavedRoute, saveRoute, validCoordinate, validRoute } from '../mapsApi';
import { formatDuration } from '../pages/routeUtils';

function initialAddress(rfq, side) {
  if (side === 'pickup') return rfq.from_address || rfq.origin_raw || [rfq.origin_city, rfq.origin_state, rfq.origin_zip].filter(Boolean).join(', ');
  return rfq.to_address || rfq.destination_raw || [rfq.destination_city, rfq.destination_state, rfq.destination_zip].filter(Boolean).join(', ');
}

function sourceText(evidence) {
  if (!evidence) return '';
  return [evidence.source, evidence.page ? `PDF page ${evidence.page}` : '', evidence.evidence_snippet].filter(Boolean).join(' · ');
}

export default function ShipmentRouteCard({ rfq }) {
  const [pickupAddress, setPickupAddress] = useState(() => initialAddress(rfq, 'pickup'));
  const [deliveryAddress, setDeliveryAddress] = useState(() => initialAddress(rfq, 'delivery'));
  const [pickup, setPickup] = useState(null);
  const [delivery, setDelivery] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [candidateSide, setCandidateSide] = useState(null);
  const [route, setRoute] = useState(null);
  const [calculatedAt, setCalculatedAt] = useState(null);
  const [busy, setBusy] = useState('');
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [fitVersion, setFitVersion] = useState(0);
  const requestId = useRef(0);
  const pickupEvidence = rfq.evidence_map?.from_address || rfq.evidence_map?.origin_raw;
  const deliveryEvidence = rfq.evidence_map?.to_address || rfq.evidence_map?.destination_raw;
  const isDemo = Boolean(pickup?.demo || delivery?.demo);
  const canCalculate = validCoordinate(pickup) && validCoordinate(delivery) && !isDemo && !busy;
  const stale = Boolean(route && (!pickup || !delivery || pickup.stale || delivery.stale));
  const statusLabel = busy === 'geocoding' ? 'Finding locations' : busy === 'calculating' ? 'Calculating' : busy === 'saving' ? 'Saving' : isDemo ? 'Demo preview' : saved ? 'Route saved' : route && !stale ? 'Calculated — not saved' : pickup && delivery ? 'Ready to calculate' : 'Confirm locations';
  const cityLevel = useMemo(() => [pickupAddress, deliveryAddress].some((value) => value && !/\d/.test(value)), [pickupAddress, deliveryAddress]);

  useEffect(() => {
    let active = true;
    getSavedRoute(rfq.id).then((data) => {
      if (!active || !data?.route || !validCoordinate(data.pickup) || !validCoordinate(data.delivery) || !validRoute(data.route)) return;
      const pText = initialAddress(rfq, 'pickup');
      const dText = initialAddress(rfq, 'delivery');
      const pickupMatches = !pText || data.pickup.label?.trim().toLowerCase() === pText.trim().toLowerCase();
      const deliveryMatches = !dText || data.delivery.label?.trim().toLowerCase() === dText.trim().toLowerCase();
      if (pickupMatches && deliveryMatches) {
        setPickupAddress(pText || data.pickup.label); setDeliveryAddress(dText || data.delivery.label);
        setPickup(data.pickup); setDelivery(data.delivery); setRoute(data.route);
        setCalculatedAt(data.calculated_at); setSaved(true); setFitVersion((v) => v + 1);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [rfq.id]);

  const editAddress = (side, value) => {
    requestId.current += 1;
    setBusy('');
    if (side === 'pickup') { setPickupAddress(value); setPickup(null); }
    else { setDeliveryAddress(value); setDelivery(null); }
    setCandidate(null); setCandidateSide(null); setRoute(null); setCalculatedAt(null); setSaved(false);
    setNotice(''); setError('');
  };

  const showDemoMap = () => {
    requestId.current += 1;
    setBusy(''); setError(''); setSaved(false); setRoute(null); setCalculatedAt(null);
    setPickupAddress((value) => value || 'Chicago, IL');
    setDeliveryAddress((value) => value || 'Dallas, TX');
    setPickup({ label: 'Demo pickup · Chicago, IL', lat: 41.8781, lon: -87.6298, demo: true });
    setDelivery({ label: 'Demo delivery · Dallas, TX', lat: 32.7767, lon: -96.797, demo: true });
    setFitVersion((v) => v + 1);
    setNotice('Demo preview: approximate city-center markers only. No driving route has been calculated.');
  };

  const findLocation = async (side, event) => {
    event?.preventDefault();
    const address = (side === 'pickup' ? pickupAddress : deliveryAddress).trim();
    if (!address) { setError(`${side === 'pickup' ? 'Pickup' : 'Delivery'} location is missing.`); return; }
    const id = ++requestId.current;
    setBusy('geocoding'); setError(''); setNotice(''); setCandidate(null); setCandidateSide(null);
    try {
      const found = await geocodeAddress(address);
      if (id !== requestId.current) return;
      if (!validCoordinate(found)) throw new Error('The backend returned invalid coordinates for this address.');
      setCandidate({ ...found, lat: Number(found.lat), lon: Number(found.lon) }); setCandidateSide(side);
    } catch (e) { if (id === requestId.current) setError(e.message?.includes('404') ? `${side === 'pickup' ? 'Pickup' : 'Delivery'} address could not be found.` : e.message || 'Could not find this location.'); }
    finally { if (id === requestId.current) setBusy(''); }
  };

  const confirmLocation = () => {
    if (!candidate || !candidateSide) return;
    if (candidateSide === 'pickup') { setPickup(candidate); setPickupAddress(candidate.label || pickupAddress); }
    else { setDelivery(candidate); setDeliveryAddress(candidate.label || deliveryAddress); }
    setCandidate(null); setCandidateSide(null); setRoute(null); setSaved(false); setNotice('Location confirmed.'); setError(''); setFitVersion((v) => v + 1);
  };

  const calculate = async () => {
    if (!canCalculate) return;
    const id = ++requestId.current;
    setBusy('calculating'); setError(''); setNotice(''); setRoute(null); setSaved(false);
    try {
      const result = await calculateMapRoute({ pickup, delivery });
      if (id !== requestId.current) return;
      if (!validRoute(result)) throw new Error('The backend returned an invalid route. Please try again.');
      setRoute(result); setCalculatedAt(result.calculated_at || null); setNotice('Route calculated — not saved.'); setFitVersion((v) => v + 1);
    } catch (e) { if (id === requestId.current) setError(e.message || 'Route could not be calculated. Please check the confirmed locations.'); }
    finally { if (id === requestId.current) setBusy(''); }
  };

  const persist = async () => {
    if (!route || stale || !pickup || !delivery || isDemo || busy) return;
    setBusy('saving'); setError(''); setNotice('');
    try {
      const data = await saveRoute(rfq.id, { pickup, delivery, route });
      if (data?.route && validRoute(data.route)) {
        setPickup(data.pickup); setDelivery(data.delivery); setRoute(data.route); setCalculatedAt(data.calculated_at || calculatedAt);
      }
      setSaved(true); setNotice('Route saved.');
    } catch (e) { setError(e.message || 'Route could not be saved. You can retry.'); }
    finally { setBusy(''); }
  };

  return <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby={`shipment-route-${rfq.id}`}>
    <header className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><MapPinned size={20}/></span><div><h2 id={`shipment-route-${rfq.id}`} className="text-lg font-bold text-slate-900">Shipment Route</h2><p className="mt-1 text-sm text-slate-500">Review locations extracted from this RFQ, confirm them, then calculate the route.</p></div></div><div className="flex flex-wrap items-center gap-2">{import.meta.env.DEV&&<button type="button" onClick={showDemoMap} disabled={Boolean(busy)} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100">Show demo map</button>}<span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{statusLabel}</span></div></header>
    <div className="grid gap-4 md:grid-cols-2">
      {[{side:'pickup',label:'Pickup location',value:pickupAddress,ev:pickupEvidence,point:pickup},{side:'delivery',label:'Delivery location',value:deliveryAddress,ev:deliveryEvidence,point:delivery}].map(({side,label,value,ev,point})=><div key={side} className="space-y-2"><label className="block text-sm font-semibold text-slate-700">{label}<input value={value} onChange={(e)=>editAddress(side,e.target.value)} onKeyDown={(e)=>{if(e.key==='Enter')findLocation(side,e);}} placeholder={`${label} is missing`} aria-label={label} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label><p className="min-h-4 text-xs text-slate-500">{sourceText(ev) ? `Source: ${sourceText(ev)}` : 'Source: extracted RFQ fields'}{!value&&<span className="ml-1 font-medium text-amber-700">{label.split(' ')[0]} location is missing</span>}</p>{point&&<p className="text-xs text-emerald-700">Confirmed: {point.label} ({point.lat.toFixed(5)}, {point.lon.toFixed(5)})</p>}<button type="button" onClick={(e)=>findLocation(side,e)} disabled={!value.trim()||Boolean(busy)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">{busy==='geocoding'?<LoaderCircle size={15} className="animate-spin"/>:<Search size={15}/>}Find {side}</button></div>)}
    </div>
    {candidate&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4" role="status"><div><p className="text-sm font-semibold text-blue-900">Confirm this location</p><p className="mt-1 text-sm text-blue-800">{candidate.label} · {candidate.lat.toFixed(5)}, {candidate.lon.toFixed(5)}</p></div><button type="button" onClick={confirmLocation} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white"><Check size={16}/>Confirm location</button></div>}
    <div className="flex flex-wrap gap-2"><button type="button" onClick={calculate} disabled={!canCalculate} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy==='calculating'?<LoaderCircle size={16} className="animate-spin"/>:<MapPinned size={16}/>}Calculate Route</button>{route&&<button type="button" onClick={()=>setFitVersion((v)=>v+1)} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium text-slate-700"><RotateCw size={15}/>Fit Route</button>}</div>
    {error&&<p role="alert" aria-live="polite" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice&&<p role="status" aria-live="polite" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {route&&pickup&&delivery ? <>
      <RouteMap pickup={pickup} delivery={delivery} routeGeometry={route.route_geometry} fitVersion={fitVersion}/>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border p-4"><p className="text-xs text-slate-500">Distance</p><p className="mt-1 font-semibold text-slate-900">{(Number(route.distance_meters)/1609.344).toLocaleString(undefined,{maximumFractionDigits:1})} miles / {(Number(route.distance_meters)/1000).toLocaleString(undefined,{maximumFractionDigits:1})} km</p></div>
        <div className="rounded-xl border p-4"><p className="text-xs text-slate-500">Estimated driving time</p><p className="mt-1 font-semibold text-slate-900">{formatDuration(Number(route.duration_seconds))}</p></div>
        <div className="rounded-xl border p-4"><p className="text-xs text-slate-500">Calculated</p><p className="mt-1 font-semibold text-slate-900">{calculatedAt?new Date(calculatedAt).toLocaleString():'—'}</p></div>
      </div>
      <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">Planning estimate only. This route is not verified for truck height, weight, hazardous materials, live traffic, or driver hours-of-service.{cityLevel&&<span className="mt-1 block font-medium">City-level location — approximate. Distance is approximate until the full address is confirmed.</span>}</p>
      <button type="button" onClick={persist} disabled={!route||stale||busy||saved} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy==='saving'?<LoaderCircle size={16} className="animate-spin"/>:<Save size={16}/ >}{saved?'Route saved':busy==='saving'?'Saving…':'Save Route'}</button>
    </> : (pickup||delivery) ? <>
      <RouteMap pickup={pickup} delivery={delivery} routeGeometry={null} fitVersion={fitVersion}/>
      <p className="text-sm text-slate-600">{isDemo?'Demo preview only: the markers use approximate city-center coordinates. No driving route or distance is being shown. Use Find for both locations and confirm the backend results to calculate a real route.':'Confirm both locations, then calculate a route to see its distance and estimated driving time.'}</p>
    </> : <div className="grid min-h-[320px] place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center md:min-h-[440px]"><div className="max-w-md"><MapPinned className="mx-auto h-8 w-8 text-slate-400"/><p className="mt-3 font-semibold text-slate-700">{!pickupAddress?'Pickup location is missing':!deliveryAddress?'Delivery location is missing':'Confirm both locations to view the route map'}</p><p className="mt-1 text-sm text-slate-500">The interactive map will show confirmed location markers and the backend route geometry.</p></div></div>}
  </section>;
}
