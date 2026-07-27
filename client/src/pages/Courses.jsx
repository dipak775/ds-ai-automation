import React from "react";
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import CrudTable from '../components/CrudTable.jsx';
import FormCard from '../components/FormCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { exportCsv } from '../utils/exportCsv.js';

const emptyForm = {
  title: '',
  duration: '',
  fee: '',
  description: '',
  status: 'Active',
  publicVisible: true,
  featured: false,
  publicOrder: 0,
  shortDescription: '',
  thumbnail: ''
};

export default function Courses() {
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  async function loadCourses() {
    setCourses(await api('/courses'));
  }

  useEffect(() => {
    loadCourses().catch((err) => setError(err.message));
  }, []);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const payload = {
      ...form,
      fee: Number(form.fee),
      publicOrder: Number.parseInt(form.publicOrder, 10) || 0,
      shortDescription: String(form.shortDescription || '').slice(0, 300),
      thumbnailUrl: form.thumbnail
    };
    await api(editingId ? `/courses/${editingId}` : '/courses', {
      method: editingId ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    resetForm();
    await loadCourses();
  }

  async function handleDelete(id) {
    await api(`/courses/${id}`, { method: 'DELETE' });
    await loadCourses();
  }

  const categories = useMemo(() => {
    return [...new Set(courses.map((course) => course.category).filter(Boolean))].sort();
  }, [courses]);

  const filteredCourses = useMemo(() => {
    const term = search.toLowerCase();
    return courses.filter((course) => {
      const courseName = course.title || course.name || '';
      const matchesSearch = courseName.toLowerCase().includes(term);
      const matchesStatus = !statusFilter || course.status === statusFilter;
      const matchesCategory = !categoryFilter || course.category === categoryFilter;
      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [courses, search, statusFilter, categoryFilter]);

  function exportCourses() {
    exportCsv('courses-export.csv', filteredCourses, [
      { label: 'Course Name', value: (row) => row.title || row.name },
      { label: 'Duration', value: (row) => row.duration },
      { label: 'Fee', value: (row) => row.fee || 0 },
      { label: 'Mode', value: (row) => row.mode || 'Offline' },
      { label: 'Status', value: (row) => row.status }
    ]);
  }

  return (
    <div className="space-y-5">
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <FormCard
        title={editingId ? 'Edit Course' : 'Add Course'}
        onSubmit={handleSubmit}
        submitLabel={editingId ? 'Update Course' : 'Save Course'}
        onReset={resetForm}
        isEditing={Boolean(editingId)}
      >
        <input placeholder="Course title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <input placeholder="Duration" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} required />
        <input placeholder="Fee" type="number" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} required />
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          <option>Active</option>
          <option>Inactive</option>
        </select>
        <textarea className="sm:col-span-2" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <label className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700">
          <input className="w-auto" type="checkbox" checked={form.publicVisible} onChange={(e) => setForm({ ...form, publicVisible: e.target.checked })} />
          Show on public website
        </label>
        <label className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700">
          <input className="w-auto" type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
          Featured course
        </label>
        <input placeholder="Public display order" type="number" min="-10000" max="10000" step="1" value={form.publicOrder} onChange={(e) => setForm({ ...form, publicOrder: e.target.value })} />
        <input placeholder="Course thumbnail path or URL" value={form.thumbnail} onChange={(e) => setForm({ ...form, thumbnail: e.target.value })} />
        <textarea className="sm:col-span-2" placeholder="Public short description" maxLength={300} value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} />
      </FormCard>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-4">
          <input placeholder="Search course name" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All status</option>
            <option>Active</option>
            <option>Inactive</option>
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
          <button type="button" onClick={exportCourses} className="rounded-md bg-ink px-4 py-2 font-semibold text-white">
            Export Courses
          </button>
        </div>
      </section>

      <CrudTable
        columns={[
          { key: 'title', label: 'Course' },
          { key: 'duration', label: 'Duration' },
          { key: 'fee', label: 'Fee', render: (row) => `Rs ${row.fee}` },
          { key: 'status', label: 'Status', render: (row) => <StatusBadge>{row.status}</StatusBadge> },
          { key: 'publicVisible', label: 'Public', render: (row) => <StatusBadge>{row.publicVisible === false ? 'Hidden' : 'Visible'}</StatusBadge> },
          { key: 'featured', label: 'Featured', render: (row) => (row.featured ? 'Yes' : 'No') }
        ]}
        rows={filteredCourses}
        onEdit={(row) => {
          setEditingId(row._id);
          setForm({
            title: row.title || '',
            duration: row.duration || '',
            fee: row.fee ?? '',
            description: row.description || '',
            status: row.status || 'Active',
            publicVisible: row.publicVisible !== false,
            featured: Boolean(row.featured),
            publicOrder: row.publicOrder ?? 0,
            shortDescription: row.shortDescription || '',
            thumbnail: row.thumbnail || row.thumbnailUrl || ''
          });
        }}
        onDelete={handleDelete}
      />
    </div>
  );
}
