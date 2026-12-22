import React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

const rupees = (value) => `Rs ${Number(value || 0).toLocaleString('en-IN')}`;

function when(value) {
  if (!value) return 'Never';
  return new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function FeeReminders() {
  const [data, setData] = useState({ items: [], count: 0, totalDue: 0 });
  const [config, setConfig] = useState({ autoSendEnabled: false, cooldownHours: 24 });
  const [lang, setLang] = useState('bn');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({ lang });
      if (search.trim()) query.set('q', search.trim());
      setData(await api(`/reminders/fees?${query.toString()}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [lang, search]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    api('/reminders/config').then(setConfig).catch(() => {});
  }, []);

  function toggle(id) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(0, 50)));
  }

  async function markSent(item) {
    setError('');
    try {
      await api('/reminders/fees/log', { method: 'POST', body: JSON.stringify({ studentId: item.studentId, channel: 'WhatsApp' }) });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function openWhatsApp(item) {
    if (!item.waLink) {
      setError(`${item.name}: no valid phone number for WhatsApp`);
      return;
    }
    window.open(item.waLink, '_blank', 'noopener,noreferrer');
  }

  async function sendSelected() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api('/reminders/fees/send', { method: 'POST', body: JSON.stringify({ studentIds: selected }) });
      setNotice(`Sent ${result.sent}, skipped ${result.skipped}, failed ${result.failed}.`);
      setSelected([]);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Fee Reminders</h3>
            <p className="mt-1 text-sm text-slate-500">
              {data.count} students owe {rupees(data.totalDue)}. A student can be reminded once every {config.cooldownHours} hours.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input className="w-48" placeholder="Search name, phone, course" value={search} onChange={(event) => setSearch(event.target.value)} />
            <select value={lang} onChange={(event) => setLang(event.target.value)} aria-label="Message language">
              <option value="bn">Bengali (Banglish)</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
        {config.autoSendEnabled && (
          <div className="mt-4 flex items-center gap-3">
            <button
              disabled={!selected.length || busy}
              onClick={sendSelected}
              className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {busy ? 'Sending...' : `Send WhatsApp to ${selected.length} selected`}
            </button>
            <span className="text-xs text-slate-500">Sent automatically using your approved WhatsApp template.</span>
          </div>
        )}
      </section>

      {error && <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{notice}</div>}

      <section className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {config.autoSendEnabled && <th className="px-3 py-3" />}
              <th className="px-3 py-3">Student</th>
              <th className="px-3 py-3">Course</th>
              <th className="px-3 py-3 text-right">Due</th>
              <th className="px-3 py-3">Last reminder</th>
              <th className="px-3 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td className="px-3 py-6 text-slate-500" colSpan={6}>Loading...</td></tr>}
            {!loading && data.items.length === 0 && <tr><td className="px-3 py-6 text-slate-500" colSpan={6}>No pending fees.</td></tr>}
            {data.items.map((item) => (
              <tr key={item.studentId} className="border-t border-slate-100 align-top">
                {config.autoSendEnabled && (
                  <td className="px-3 py-3">
                    <input type="checkbox" checked={selected.includes(item.studentId)} onChange={() => toggle(item.studentId)} aria-label={`Select ${item.name}`} />
                  </td>
                )}
                <td className="px-3 py-3">
                  <p className="font-semibold text-ink">{item.name}</p>
                  <p className="text-xs text-slate-500">{item.phone}</p>
                </td>
                <td className="px-3 py-3 text-slate-700">{item.course}</td>
                <td className="px-3 py-3 text-right font-semibold text-red-600">{rupees(item.dueAmount)}</td>
                <td className="px-3 py-3 text-slate-600">
                  {when(item.lastReminderAt)}
                  {item.cooldownRemainingMinutes > 0 && <p className="text-xs text-amber-600">Reminded recently</p>}
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => openWhatsApp(item)} className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700">
                      WhatsApp
                    </button>
                    <button onClick={() => markSent(item)} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                      Mark as sent
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-xs text-slate-500">
        WhatsApp opens with the message ready. Press send there, then come back and tap "Mark as sent" so the cooldown and history stay correct.
      </p>
    </div>
  );
}
