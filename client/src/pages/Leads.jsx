import React from "react";
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import CrudTable from '../components/CrudTable.jsx';
import FormCard from '../components/FormCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { exportCsv } from '../utils/exportCsv.js';

const emptyForm = {
  name: '',
  phone: '',
  email: '',
  interestedCourse: '',
  source: 'Walk-in',
  status: 'New',
  notes: '',
  nextFollowUpDate: '',
  followUpStatus: 'Pending'
};

export default function Leads() {
  const [leads, setLeads] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [followUpFilter, setFollowUpFilter] = useState('');

  async function loadLeads() {
    setLeads(await api('/leads'));
  }

  useEffect(() => {
    loadLeads().catch((err) => setError(err.message));
  }, []);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    await api(editingId ? `/leads/${editingId}` : '/leads', {
      method: editingId ? 'PUT' : 'POST',
      body: JSON.stringify(form)
    });
    resetForm();
    await loadLeads();
  }

  async function handleDelete(id) {
    await api(`/leads/${id}`, { method: 'DELETE' });
    await loadLeads();
  }

  const filteredLeads = useMemo(() => {
    const term = search.toLowerCase();
    return leads.filter((lead) => {
      const matchesSearch = [lead.name, lead.phone, lead.interestedCourse].some((value) => String(value || '').toLowerCase().includes(term));
      const matchesStatus = !statusFilter || lead.status === statusFilter;
      const matchesFollowUp = !followUpFilter || (lead.followUpStatus || 'Pending') === followUpFilter;
      return matchesSearch && matchesStatus && matchesFollowUp;
    });
  }, [leads, search, statusFilter, followUpFilter]);

  function exportLeads() {
    exportCsv('leads-export.csv', filteredLeads, [
      { label: 'Name', value: (row) => row.name },
      { label: 'Phone', value: (row) => row.phone },
      { label: 'WhatsApp', value: (row) => row.whatsapp || row.phone },
      { label: 'Interested Course', value: (row) => row.interestedCourse },
      { label: 'Status', value: (row) => row.status },
      { label: 'Follow-up Date', value: (row) => (row.nextFollowUpDate ? row.nextFollowUpDate.slice(0, 10) : '') },
      { label: 'Source', value: (row) => row.source },
      { label: 'Notes', value: (row) => row.notes }
    ]);
  }

  return (
    <div className="space-y-5">
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <FormCard
        title={editingId ? 'Edit Lead' : 'Add Lead'}
        onSubmit={handleSubmit}
        submitLabel={editingId ? 'Update Lead' : 'Save Lead'}
        onReset={resetForm}
        isEditing={Boolean(editingId)}
      >
        <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
        <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input placeholder="Interested course" value={form.interestedCourse} onChange={(e) => setForm({ ...form, interestedCourse: e.target.value })} required />
        <input placeholder="Source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          <option>New</option>
          <option>Contacted</option>
          <option>Interested</option>
          <option>Not Interested</option>
          <option>Converted</option>
        </select>
        <input type="date" value={form.nextFollowUpDate} onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })} />
        <select value={form.followUpStatus} onChange={(e) => setForm({ ...form, followUpStatus: e.target.value })}>
          <option>Pending</option>
          <option>Done</option>
          <option>Missed</option>
        </select>
        <textarea placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </FormCard>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-4">
          <input placeholder="Search name, phone, course" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All status</option>
            <option>New</option>
            <option>Contacted</option>
            <option>Interested</option>
            <option>Not Interested</option>
            <option>Converted</option>
          </select>
          <select value={followUpFilter} onChange={(e) => setFollowUpFilter(e.target.value)}>
            <option value="">All follow-ups</option>
            <option>Pending</option>
            <option>Done</option>
            <option>Missed</option>
          </select>
          <button type="button" onClick={exportLeads} className="rounded-md bg-ink px-4 py-2 font-semibold text-white">
            Export Leads
          </button>
        </div>
      </section>

      <CrudTable
        columns={[
          { key: 'name', label: 'Name' },
          { key: 'phone', label: 'Phone' },
          { key: 'interestedCourse', label: 'Course' },
          { key: 'status', label: 'Status', render: (row) => <StatusBadge>{row.status}</StatusBadge> },
          { key: 'followUpStatus', label: 'Follow-up', render: (row) => <StatusBadge>{row.followUpStatus || 'Pending'}</StatusBadge> }
        ]}
        rows={filteredLeads}
        onEdit={(row) => {
          setEditingId(row._id);
          setForm({
            name: row.name,
            phone: row.phone,
            email: row.email || '',
            interestedCourse: row.interestedCourse,
            source: row.source || 'Walk-in',
            status: row.status,
            notes: row.notes || '',
            nextFollowUpDate: row.nextFollowUpDate ? row.nextFollowUpDate.slice(0, 10) : '',
            followUpStatus: row.followUpStatus || 'Pending'
          });
        }}
        onDelete={handleDelete}
      />
    </div>
  );
}
