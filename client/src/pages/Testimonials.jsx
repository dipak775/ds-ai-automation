import React from "react";
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import CrudTable from '../components/CrudTable.jsx';
import FormCard from '../components/FormCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

const emptyForm = {
  studentName: '',
  courseName: '',
  reviewText: '',
  rating: '5',
  photo: '',
  permissionConfirmed: false,
  verified: false,
  published: false,
  displayOrder: 0
};

function initialFor(name) {
  return String(name || 'S').trim().charAt(0).toUpperCase() || 'S';
}

function StudentAvatar({ row }) {
  const [failed, setFailed] = useState(false);

  if (!row.photo || failed) {
    return (
      <span className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-sm font-bold text-brand">
        {initialFor(row.studentName)}
      </span>
    );
  }

  return (
    <img
      src={row.photo}
      alt={`${row.studentName} student photo`}
      onError={() => setFailed(true)}
      className="h-10 w-10 rounded-full object-cover"
    />
  );
}

export default function Testimonials() {
  const [testimonials, setTestimonials] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadTestimonials() {
    setLoading(true);
    try {
      setTestimonials(await api('/v1/admin/testimonials'));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTestimonials();
  }, []);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setError('');
  }

  function updateField(field, value) {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === 'permissionConfirmed' && !value) next.published = false;
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');

    const payload = {
      studentName: form.studentName,
      courseName: form.courseName,
      reviewText: form.reviewText,
      rating: Number.parseInt(form.rating, 10),
      photo: form.photo,
      permissionConfirmed: Boolean(form.permissionConfirmed),
      verified: Boolean(form.verified),
      published: Boolean(form.permissionConfirmed && form.published),
      displayOrder: Number.parseInt(form.displayOrder, 10) || 0
    };

    try {
      await api(editingId ? `/v1/admin/testimonials/${editingId}` : '/v1/admin/testimonials', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      setSuccess(editingId ? 'Testimonial updated.' : 'Testimonial saved.');
      resetForm();
      await loadTestimonials();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this testimonial? This action cannot be undone.')) return;
    try {
      await api(`/v1/admin/testimonials/${id}`, { method: 'DELETE' });
      setSuccess('Testimonial deleted.');
      await loadTestimonials();
    } catch (err) {
      setError(err.message);
    }
  }

  const sortedTestimonials = useMemo(() => testimonials, [testimonials]);

  return (
    <div className="space-y-5">
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {success && <div className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</div>}
      <FormCard
        title={editingId ? 'Edit Testimonial' : 'Add Testimonial'}
        onSubmit={handleSubmit}
        submitLabel={editingId ? 'Update Testimonial' : 'Save Testimonial'}
        onReset={resetForm}
        isEditing={Boolean(editingId)}
      >
        <input placeholder="Student name" value={form.studentName} onChange={(e) => updateField('studentName', e.target.value)} maxLength={100} required />
        <input placeholder="Course name" value={form.courseName} onChange={(e) => updateField('courseName', e.target.value)} maxLength={150} required />
        <select value={form.rating} onChange={(e) => updateField('rating', e.target.value)} required>
          <option value="1">1 star</option>
          <option value="2">2 stars</option>
          <option value="3">3 stars</option>
          <option value="4">4 stars</option>
          <option value="5">5 stars</option>
        </select>
        <input placeholder="Display order" type="number" min="-10000" max="10000" step="1" value={form.displayOrder} onChange={(e) => updateField('displayOrder', e.target.value)} />
        <input className="sm:col-span-2" placeholder="Photo path or URL" value={form.photo} onChange={(e) => updateField('photo', e.target.value)} maxLength={500} />
        <textarea className="sm:col-span-2" placeholder="Review text" value={form.reviewText} onChange={(e) => updateField('reviewText', e.target.value)} maxLength={1000} required />
        <label className="sm:col-span-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span className="flex items-center gap-2 font-semibold">
            <input className="w-auto" type="checkbox" checked={form.permissionConfirmed} onChange={(e) => updateField('permissionConfirmed', e.target.checked)} />
            Permission confirmed
          </span>
          <span className="mt-1 block">
            Confirm that the student or guardian has permitted this photo and review to be displayed publicly.
          </span>
        </label>
        <label className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700">
          <input className="w-auto" type="checkbox" checked={form.verified} onChange={(e) => updateField('verified', e.target.checked)} />
          Verified student
        </label>
        <label className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm ${form.permissionConfirmed ? 'border-slate-200 text-slate-700' : 'border-slate-200 bg-slate-50 text-slate-400'}`}>
          <input className="w-auto" type="checkbox" checked={form.published} disabled={!form.permissionConfirmed} onChange={(e) => updateField('published', e.target.checked)} />
          Published
        </label>
      </FormCard>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-ink">Student Testimonials</h3>
            <p className="text-sm text-slate-500">Only published records with permission confirmed can appear on the public website.</p>
          </div>
          {loading ? <span className="text-sm text-slate-500">Loading...</span> : null}
        </div>
      </section>

      <CrudTable
        columns={[
          { key: 'photo', label: 'Photo', render: (row) => <StudentAvatar row={row} /> },
          { key: 'studentName', label: 'Student' },
          { key: 'courseName', label: 'Course' },
          { key: 'rating', label: 'Rating', render: (row) => `${row.rating}/5` },
          { key: 'verified', label: 'Verified', render: (row) => (row.verified ? 'Yes' : 'No') },
          { key: 'permissionConfirmed', label: 'Permission', render: (row) => <StatusBadge>{row.permissionConfirmed ? 'Confirmed' : 'Missing'}</StatusBadge> },
          { key: 'published', label: 'Status', render: (row) => <StatusBadge>{row.published ? 'Published' : 'Draft'}</StatusBadge> },
          { key: 'displayOrder', label: 'Order' }
        ]}
        rows={sortedTestimonials}
        onEdit={(row) => {
          setEditingId(row._id);
          setForm({
            studentName: row.studentName || '',
            courseName: row.courseName || '',
            reviewText: row.reviewText || '',
            rating: String(row.rating || 5),
            photo: row.photo || '',
            permissionConfirmed: Boolean(row.permissionConfirmed),
            verified: Boolean(row.verified),
            published: Boolean(row.published),
            displayOrder: row.displayOrder ?? 0
          });
        }}
        onDelete={handleDelete}
      />
    </div>
  );
}
