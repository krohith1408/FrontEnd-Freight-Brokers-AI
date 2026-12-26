import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Plus, RefreshCw, ShieldCheck, Upload, X } from 'lucide-react';
import { createCarrier, listCarriers, matchCarriers, verifyCarrierFmcsa } from '../api';

function parseCsvRows(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const splitLine = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i += 1; }
        else inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  return lines.slice(1).map((line) => {
    const vals = splitLine(line);
    const row = {};
    headers.forEach((h, idx) => { row[h] = vals[idx] ?? ''; });
    return {
      name: row.name || row.legal_name || row.carrier_name || '',
      mc_number: row.mc_number || row.mc || '',
      dot_number: row.dot_number || row.dot || '',
      email: row.email || row.dispatch_email || '',
      phone: row.phone || row.phone_number || '',
      state: row.state || '',
      equipment_types: row.equipment_types ? row.equipment_types.split(';').map((s) => s.trim()).filter(Boolean) : [],
    };
  }).filter((r) => r.name);
}

export default function Carriers({ selectedRfqId }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [items, setItems] = useState([]);
  const [matched, setMatched] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedRows, setUploadedRows] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', mc_number: '', dot_number: '', email: '', phone: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [allRes, matchRes] = await Promise.all([
        listCarriers().catch(() => null),
        selectedRfqId ? matchCarriers(selectedRfqId).catch(() => null) : Promise.resolve(null),
      ]);
      const carrierList = Array.isArray(allRes) ? allRes : allRes?.items || allRes?.carriers || [];
      setItems(carrierList);
      setMatched(matchRes?.carriers || []);
    } catch (e) {
      setError(e.message || 'Unable to load carriers.');
    } finally {
      setLoading(false);
    }
  }, [selectedRfqId]);

  useEffect(() => {
    load();
  }, [load]);

  const combinedRows = useMemo(() => {
    const byKey = new Map();
    items.forEach((c) => {
      const status = String(c.verification_status || (c.verified ? 'VERIFIED' : 'UNVERIFIED')).toUpperCase();
      byKey.set(c.id || c.dot_number || c.mc_number || c.name, {
        ...c,
        name: c.name || c.legal_name,
        verified: status === 'VERIFIED',
        verification_status: status,
      });
    });
    matched.forEach((c, i) => {
      const key = c.id || c.dot_number || `match-${i}`;
      if (!byKey.has(key)) {
        const status = c.verified ? 'VERIFIED' : 'UNVERIFIED';
        byKey.set(key, { ...c, name: c.legal_name || c.name, verification_status: status });
      }
    });
    uploadedRows.forEach((c, i) => {
      const key = c.id || c.dot_number || c.mc_number || `uploaded-${i}`;
      if (!byKey.has(key)) {
        byKey.set(key, { ...c, verified: false, verification_status: c.verification_status || 'UNVERIFIED' });
      }
    });
    return [...byKey.values()];
  }, [items, matched, uploadedRows]);

  const rows = useMemo(
    () =>
      combinedRows.filter(
        (c) =>
          (filter === 'All' || (filter === 'Verified' && c.verified) || (filter === 'Pending' && !c.verified)) &&
          `${c.name || ''} ${c.mc_number || ''} ${c.dot_number || ''} ${c.state || ''} ${(c.equipment_types || []).join(' ')}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [combinedRows, filter, search],
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await createCarrier(form);
      setNotice(`Carrier "${form.name}" created (starts UNVERIFIED until FMCSA check).`);
      setForm({ name: '', mc_number: '', dot_number: '', email: '', phone: '' });
      setShowAdd(false);
      await load();
    } catch (err) {
      setError(err.message || 'Could not create carrier.');
    }
  };

  const handleVerify = async (carrier) => {
    if (!carrier.id) {
      setError('This matched carrier is not yet saved as a Carrier record. Add it first to verify.');
      return;
    }
    setError('');
    setNotice('');
    try {
      await verifyCarrierFmcsa(carrier.id, {
        verification_status: 'VERIFIED',
        fmcsa_notes: 'Active authority verified by broker',
        verified_by: 'broker',
      });
      setNotice(`${carrier.name} marked VERIFIED via FMCSA handoff.`);
      await load();
    } catch (err) {
      setError(err.message || 'FMCSA verification failed.');
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = [
      'name,mc_number,dot_number,email,phone,state,equipment_types',
      'Heartland Express,MC-412890,198234,dispatch@heartland.com,555-210-3300,IA,Dry Van;Reefer',
      'Sunbelt Freight LLC,MC-774120,334910,ops@sunbeltfreight.com,555-410-8820,TX,Flatbed;Tanker',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-carriers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    setNotice('');
    try {
      const text = await file.text();
      const parsed = parseCsvRows(text);
      if (!parsed.length) {
        setError('No valid carrier rows found in CSV. Include header: name,mc_number,dot_number,email,phone');
        return;
      }
      let savedCount = 0;
      const localFallback = [];
      for (const row of parsed) {
        try {
          await createCarrier({
            name: row.name,
            mc_number: row.mc_number,
            dot_number: row.dot_number,
            email: row.email,
            phone: row.phone,
          });
          savedCount += 1;
        } catch {
          localFallback.push(row);
        }
      }
      if (localFallback.length) {
        setUploadedRows((prev) => [...localFallback, ...prev]);
      }
      await load();
      setNotice(
        savedCount === parsed.length
          ? `Uploaded and saved ${savedCount} carrier(s) from ${file.name}.`
          : `Displayed ${parsed.length} carrier(s) from ${file.name} (${savedCount} saved to API, ${localFallback.length} shown locally).`,
      );
    } catch (err) {
      setError(err.message || 'Could not read carrier CSV file.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Carrier Directory &amp; FMCSA Verification</h1>
          <p className="text-sm text-slate-500">
            Manage carrier records (`POST /api/v1/carriers`) and complete FMCSA verification before tendering loads.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download size={14} /> Sample CSV
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
            <Upload size={14} /> {uploading ? 'Uploading…' : 'Upload Carriers CSV'}
            <input type="file" accept=".csv" onChange={handleCsvUpload} disabled={uploading} className="hidden" />
          </label>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            {showAdd ? <><X size={14} /> Cancel</> : <><Plus size={14} /> Add Carrier</>}
          </button>
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 size={16} /> {notice}
        </p>
      )}

      {showAdd && (
        <form onSubmit={handleCreate} className="grid gap-3 rounded-2xl border bg-white p-5 shadow-sm sm:grid-cols-3">
          <input required placeholder="Carrier Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
          <input required placeholder="MC Number (e.g. MC-123456)" value={form.mc_number} onChange={(e) => setForm({ ...form, mc_number: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
          <input required placeholder="DOT Number" value={form.dot_number} onChange={(e) => setForm({ ...form, dot_number: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
          <input type="email" required placeholder="Dispatch Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
          <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
          <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
            Save Carrier (UNVERIFIED)
          </button>
        </form>
      )}

      <div className="flex flex-wrap gap-3 rounded-xl border bg-white p-4">
        <input
          placeholder="Search carrier name, MC or DOT number"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 rounded-lg border p-2 text-sm"
        />
        {['All', 'Verified', 'Pending'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${filter === s ? 'bg-blue-700 text-white' : 'border bg-white text-slate-700'}`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              {['Carrier', 'MC / DOT', 'Contact', 'Verification Status', 'Action'].map((s) => (
                <th key={s} className="p-4">{s}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((c, i) => (
              <tr key={c.id || c.dot_number || i} className="hover:bg-slate-50">
                <td className="p-4 font-semibold text-slate-900">{c.name || '—'}</td>
                <td className="p-4 font-mono text-xs text-slate-700">
                  {c.mc_number || '—'} · DOT {c.dot_number || '—'}
                </td>
                <td className="p-4 text-xs text-slate-600">
                  {c.email || '—'} {c.phone ? `· ${c.phone}` : ''}
                </td>
                <td className="p-4">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {c.verification_status}
                  </span>
                </td>
                <td className="p-4">
                  {!c.verified && (
                    <button
                      type="button"
                      onClick={() => handleVerify(c)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <ShieldCheck size={14} /> Verify FMCSA
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="p-8 text-center text-slate-500">
            {loading ? 'Loading carriers…' : 'No carriers found. Click "+ Add Carrier" above to create one.'}
          </p>
        )}
      </div>
    </div>
  );
}
