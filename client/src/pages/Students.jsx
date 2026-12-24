import React from "react";
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import CrudTable from '../components/CrudTable.jsx';
import FormCard from '../components/FormCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { exportCsv } from '../utils/exportCsv.js';
import { escapeHtml, printHtml } from '../utils/print.js';

const emptyForm = {
  name: '',
  guardianName: '',
  phone: '',
  whatsapp: '',
  email: '',
  photoUrl: '',
  address: '',
  courseId: '',
  course: '',
  courseDuration: '',
  batchTiming: '',
  admissionDate: '',
  completionDate: '',
  totalFee: '',
  attendancePercentage: '',
  examStatus: 'Pending',
  nextFollowUpDate: '',
  followUpStatus: 'Pending',
  feeStatus: 'Pending',
  status: 'Active'
};

export default function Students() {
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [loginInfo, setLoginInfo] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [certificateFilter, setCertificateFilter] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState('');

  async function loadStudents() {
    setStudents(await api('/students'));
  }

  async function loadCourses() {
    setCoursesLoading(true);
    setCoursesError('');

    try {
      const data = await api('/courses');
      setCourses(data.filter((course) => course.status !== 'Inactive' && course.active !== false));
    } catch (err) {
      setCoursesError('Unable to load courses. Please check server.');
    } finally {
      setCoursesLoading(false);
    }
  }

  useEffect(() => {
    loadStudents().catch((err) => setError(err.message));
    loadCourses();
  }, []);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const requiredFields = [form.name, form.phone, form.course, form.admissionDate, form.totalFee, form.feeStatus, form.status, form.examStatus];
    if (requiredFields.some((value) => !String(value || '').trim())) {
      setError('Please fill all required fields marked with *.');
      return;
    }

    const payload = {
      ...form,
      certificateStatus: undefined,
      totalFee: Number(form.totalFee || 0),
      attendancePercentage: Number(form.attendancePercentage || 0)
    };
    setLoginInfo(null);
    const saved = await api(editingId ? `/students/${editingId}` : '/students', {
      method: editingId ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    if (!editingId && saved?.portalLogin) setLoginInfo({ name: payload.name, ...saved.portalLogin });
    resetForm();
    await loadStudents();
  }

  async function handleDelete(id) {
    await api(`/students/${id}`, { method: 'DELETE' });
    await loadStudents();
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      window.alert('Please choose a PNG, JPG or WebP photo.');
      event.target.value = '';
      return;
    }
    if (file.size > 300 * 1024) {
      window.alert('Photo is too large. Please use an image under 300 KB.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setForm((current) => ({ ...current, photoUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
  }

  function handleCourseChange(event) {
    const courseId = event.target.value;
    if (courseId === '__current__') return;

    const selectedCourse = courses.find((course) => course._id === courseId);
    if (!selectedCourse) {
      setForm({ ...form, courseId: '', course: '', courseDuration: '', totalFee: '' });
      return;
    }

    setForm({
      ...form,
      courseId: selectedCourse._id,
      course: getCourseName(selectedCourse),
      courseDuration: selectedCourse.duration || '',
      totalFee: selectedCourse.fee ?? '',
      batchTiming: selectedCourse.batchTiming || form.batchTiming
    });
  }

  function isCertificateEligible(student) {
    return getCertificateEligibility(student).eligible;
  }

  const filteredStudents = useMemo(() => {
    const term = search.toLowerCase();
    return students.filter((student) => {
      const matchesSearch = [student.name, student.phone, student.course].some((value) => String(value || '').toLowerCase().includes(term));
      const matchesStatus = !statusFilter || student.status === statusFilter;
      const matchesPayment = !paymentFilter || student.feeStatus === paymentFilter;
      const matchesAttendance = !attendanceFilter || (student.attendancePercentage || 0) < 80;
      const eligible = isCertificateEligible(student);
      const matchesCertificate =
        !certificateFilter ||
        (certificateFilter === 'Eligible' && eligible) ||
        (certificateFilter === 'Not Eligible' && !eligible);
      return matchesSearch && matchesStatus && matchesPayment && matchesAttendance && matchesCertificate;
    });
  }, [students, search, statusFilter, paymentFilter, attendanceFilter, certificateFilter]);

  function exportStudents() {
    exportCsv('students-export.csv', filteredStudents, [
      { label: 'Name', value: (row) => row.name },
      { label: 'Guardian Name', value: (row) => row.guardianName },
      { label: 'Phone', value: (row) => row.phone },
      { label: 'WhatsApp', value: (row) => row.whatsapp },
      { label: 'Course', value: (row) => row.course },
      { label: 'Fee', value: (row) => row.totalFee || 0 },
      { label: 'Payment Status', value: (row) => row.feeStatus },
      { label: 'Attendance', value: (row) => row.attendancePercentage || 0 },
      { label: 'Exam Status', value: (row) => row.examStatus },
      { label: 'Certificate Status', value: (row) => (isCertificateEligible(row) ? 'Eligible' : 'Not Eligible') },
      { label: 'Admission Date', value: (row) => formatDate(row.admissionDate) }
    ]);
  }

  function printAdmissionForm(student) {
    const admissionDate = formatDate(student.admissionDate);
    const body = `<div class="no-print print-toolbar">
      <button type="button" onclick="window.print()">Print Admission Form / Download as PDF</button>
      <p>Before printing, turn off Headers and Footers, enable Background graphics, and select portrait orientation.</p>
    </div>
    <div class="sheet admission-print-page">
      <div class="center">
        <h1 class="title">DS Computer Institute</h1>
        <p class="subtitle muted">Thana Road, Dhupguri, West Bengal | Call: 7679004777 | WhatsApp: 8327587395</p>
        <h2>Admission Form</h2>
      </div>
      <div class="section grid">
        ${field('Student Name', student.name)}
        ${field('Guardian Name', student.guardianName)}
        ${field('Phone', student.phone)}
        ${field('WhatsApp', student.whatsapp || student.phone)}
        ${field('Address', student.address)}
        ${field('Course', student.course)}
        ${field('Course Duration', student.courseDuration)}
        ${field('Batch Timing', student.batchTiming)}
        ${field('Total Fee', `Rs ${student.totalFee || 0}`)}
        ${field('Payment Status', student.feeStatus)}
        ${field('Admission Date', admissionDate)}
        ${field('Attendance Requirement', 'Minimum 80%')}
      </div>
      <div class="section">
        <h3>Terms</h3>
        <ul>
          <li>No separate admission fee.</li>
          <li>Minimum 40% advance.</li>
          <li>No refund.</li>
          <li>80% attendance required for certificate.</li>
          <li>Certificate after course completion and exam.</li>
        </ul>
      </div>
      <div class="sign"><div class="sign-line">Authorized Signature</div></div>
    </div>`;
    printHtml(`Admission Form - ${student.name}`, body, {
      pageSize: 'A4',
      pageMargin: '0',
      autoPrint: false
    });
  }

  function printCertificate(student) {
    const eligibility = getCertificateEligibility(student);
    if (!eligibility.eligible) {
      window.alert(getEligibilityReason(student));
      return;
    }

    const completionDate = formatDate(student.completionDate) || new Date().toISOString().slice(0, 10);
    const certificateId = getCertificateId(student);
    const body = `<div class="no-print print-toolbar">
      <button type="button" onclick="window.print()">Print Certificate / Download as PDF</button>
      <p>Before printing, turn off Headers and Footers, enable Background graphics, and select portrait orientation.</p>
    </div>
    <div class="sheet certificate admission-print-page center">
      <p class="muted">Certificate ID: ${escapeHtml(certificateId)}</p>
      <h1 class="title">DS Computer Institute</h1>
      <p class="subtitle muted">Thana Road, Dhupguri, West Bengal | Call: 7679004777 | WhatsApp: 8327587395</p>
      <div class="cert-title">Certificate of Completion</div>
      <p>This is to certify that</p>
      <div class="student-name">${escapeHtml(student.name)}</div>
      <p>has successfully completed</p>
      <h2>${escapeHtml(student.course)}</h2>
      <p>Duration: ${escapeHtml(student.courseDuration || 'As per course record')}</p>
      <p>Completion Date: ${escapeHtml(completionDate)}</p>
      <div class="sign"><div class="sign-line">Authorized Signature</div></div>
    </div>`;
    printHtml(`Certificate - ${student.name}`, body, {
      pageSize: 'A4',
      pageMargin: '0',
      autoPrint: false
    });
  }

  return (
    <div className="space-y-5">
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {loginInfo && (
        <div className={`rounded-md border px-4 py-3 text-sm ${loginInfo.created ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{loginInfo.name} was saved.</p>
              {loginInfo.created ? (
                <p className="mt-1">
                  Student portal login: <strong>User ID {loginInfo.phone}</strong>, <strong>password <code className="rounded bg-white px-1.5 py-0.5 font-mono">{loginInfo.password}</code></strong>.
                  Tell the student, and ask them to change it from Profile after logging in. They also need course access under Learning Content, Student Course Access.
                </p>
              ) : (
                <p className="mt-1">{loginInfo.reason}</p>
              )}
            </div>
            <button type="button" onClick={() => setLoginInfo(null)} className="text-xs font-semibold underline">Close</button>
          </div>
        </div>
      )}
      <FormCard
        title={editingId ? 'Edit Student' : 'Add Student'}
        onSubmit={handleSubmit}
        submitLabel={editingId ? 'Update Student' : 'Save Student'}
        onReset={resetForm}
        isEditing={Boolean(editingId)}
        noValidate
      >
        <FormSection title="Basic Information">
          <Field label="Student Name" required>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Guardian Name">
            <input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} />
          </Field>
          <Field label="Student Photo" helper="Upload passport-size photo for certificate.">
            <input type="file" accept="image/*" onChange={handlePhotoChange} />
            {form.photoUrl && <p className="mt-1 text-xs font-medium text-brand">Photo selected</p>}
          </Field>
          <Field label="Email Address">
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Full Address" className="sm:col-span-2">
            <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </Field>
        </FormSection>

        <FormSection title="Contact Information">
          <Field label="Phone Number" required>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="WhatsApp Number">
            <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
          </Field>
        </FormSection>

        <FormSection title="Course Information">
          <Field label="Course Name" required>
            {coursesLoading ? (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">Loading courses...</div>
            ) : (
              <select value={getSelectedCourseValue(form, courses)} onChange={handleCourseChange}>
                <option value="">Select course</option>
                {form.course && !findCourseForForm(form, courses) && (
                  <option value="__current__">{form.course} — Current saved course</option>
                )}
                {courses.map((course) => (
                  <option key={course._id} value={course._id}>
                    {formatCourseOption(course)}
                  </option>
                ))}
              </select>
            )}
            {coursesError && <span className="mt-1 block text-xs text-red-600">{coursesError}</span>}
          </Field>
          <Field label="Course Duration">
            <input value={form.courseDuration} onChange={(e) => setForm({ ...form, courseDuration: e.target.value })} />
          </Field>
          <Field label="Batch Timing">
            <input value={form.batchTiming} onChange={(e) => setForm({ ...form, batchTiming: e.target.value })} />
          </Field>
          <Field label="Admission Date" required>
            <input type="date" value={form.admissionDate} onChange={(e) => setForm({ ...form, admissionDate: e.target.value })} />
          </Field>
          <Field label="Completion Date">
            <input type="date" value={form.completionDate} onChange={(e) => setForm({ ...form, completionDate: e.target.value })} />
          </Field>
        </FormSection>

        <FormSection title="Payment & Attendance">
          <Field label="Total Course Fee" required>
            <input type="number" value={form.totalFee} onChange={(e) => setForm({ ...form, totalFee: e.target.value })} />
          </Field>
          <Field label="Payment Status" required helper="Certificate is allowed only after full payment.">
            <select value={form.feeStatus} onChange={(e) => setForm({ ...form, feeStatus: e.target.value })}>
              <option>Pending</option>
              <option>Partial</option>
              <option>Paid</option>
            </select>
          </Field>
          <Field label="Attendance Percentage" helper="Minimum 80% attendance required for certificate.">
            <input type="number" min="0" max="100" value={form.attendancePercentage} onChange={(e) => setForm({ ...form, attendancePercentage: e.target.value })} />
          </Field>
        </FormSection>

        <FormSection title="Academic & Certificate Status">
          <Field label="Student Status" required>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option>Active</option>
              <option>Completed</option>
              <option>Dropped</option>
            </select>
          </Field>
          <Field label="Exam Status" required helper="Certificate is generated only after exam passed/completed.">
            <select value={form.examStatus} onChange={(e) => setForm({ ...form, examStatus: e.target.value })}>
              <option>Pending</option>
              <option>Passed</option>
              <option>Completed</option>
              <option>Failed</option>
            </select>
          </Field>
          <Field label="Certificate Status" required>
            <select value={getFormCertificateStatus(form)} disabled>
              <option>Not Eligible</option>
              <option>Eligible</option>
            </select>
          </Field>
        </FormSection>

        <FormSection title="Follow-up Information">
          <Field label="Next Follow-up Date">
            <input type="date" value={form.nextFollowUpDate} onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })} />
          </Field>
          <Field label="Follow-up Status">
            <select value={form.followUpStatus} onChange={(e) => setForm({ ...form, followUpStatus: e.target.value })}>
              <option>Pending</option>
              <option>Done</option>
              <option>Missed</option>
            </select>
          </Field>
        </FormSection>
      </FormCard>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-6">
          <input placeholder="Search name, phone, course" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All status</option>
            <option>Active</option>
            <option>Completed</option>
            <option>Dropped</option>
          </select>
          <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
            <option value="">All payments</option>
            <option>Pending</option>
            <option>Partial</option>
            <option>Paid</option>
          </select>
          <select value={certificateFilter} onChange={(e) => setCertificateFilter(e.target.value)}>
            <option value="">All certificates</option>
            <option>Eligible</option>
            <option>Not Eligible</option>
          </select>
          <select value={attendanceFilter} onChange={(e) => setAttendanceFilter(e.target.value)}>
            <option value="">All attendance</option>
            <option value="Below 80">Below 80%</option>
          </select>
          <button type="button" onClick={exportStudents} className="rounded-md bg-ink px-4 py-2 font-semibold text-white">
            Export Students
          </button>
        </div>
      </section>

      <CrudTable
        columns={[
          { key: 'name', label: 'Name' },
          { key: 'phone', label: 'Phone' },
          { key: 'course', label: 'Course' },
          {
            key: 'attendancePercentage',
            label: 'Attendance',
            render: (row) => (
              <span className={(row.attendancePercentage || 0) < 80 ? 'font-semibold text-red-700' : ''}>
                {row.attendancePercentage || 0}%
              </span>
            )
          },
          { key: 'feeStatus', label: 'Fee', render: (row) => <StatusBadge>{row.feeStatus}</StatusBadge> },
          { key: 'examStatus', label: 'Exam', render: (row) => <StatusBadge>{row.examStatus || 'Pending'}</StatusBadge> },
          { key: 'status', label: 'Status', render: (row) => <StatusBadge>{row.status}</StatusBadge> }
        ]}
        rows={filteredStudents}
        onEdit={(row) => {
          setEditingId(row._id);
          setForm({
            name: row.name,
            guardianName: row.guardianName || '',
            phone: row.phone,
            whatsapp: row.whatsapp || '',
            email: row.email || '',
            photoUrl: row.photoUrl || '',
            address: row.address || '',
            courseId: row.courseId || '',
            course: row.course,
            courseDuration: row.courseDuration || '',
            batchTiming: row.batchTiming || '',
            admissionDate: row.admissionDate ? row.admissionDate.slice(0, 10) : '',
            completionDate: row.completionDate ? row.completionDate.slice(0, 10) : '',
            totalFee: row.totalFee || '',
            attendancePercentage: row.attendancePercentage || '',
            examStatus: row.examStatus || 'Pending',
            nextFollowUpDate: row.nextFollowUpDate ? row.nextFollowUpDate.slice(0, 10) : '',
            followUpStatus: row.followUpStatus || 'Pending',
            feeStatus: row.feeStatus,
            status: row.status
          });
        }}
        onDelete={handleDelete}
        renderActions={(row) => (
          <>
            <button
              type="button"
              onClick={() => printAdmissionForm(row)}
              className="ml-2 rounded-md bg-brand px-3 py-1.5 font-medium text-white hover:bg-teal-800"
            >
              Admission Form
            </button>
            <button
              type="button"
              onClick={() => printCertificate(row)}
              title={isCertificateEligible(row) ? 'Print certificate' : getEligibilityReason(row)}
              className={`ml-2 rounded-md px-3 py-1.5 font-medium ${
                isCertificateEligible(row)
                  ? 'bg-ink text-white hover:bg-slate-800'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
              }`}
            >
              Certificate
            </button>
          </>
        )}
      />
    </div>
  );
}

function field(label, value) {
  return `<div class="field"><div class="label">${escapeHtml(label)}</div><div class="value">${escapeHtml(value || '-')}</div></div>`;
}

function FormSection({ title, children }) {
  return (
    <section className="sm:col-span-2">
      <h4 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold uppercase tracking-wide text-ink">{title}</h4>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Field({ label, required = false, helper = '', className = '', children }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-semibold text-slate-700">
        {label}
        {required ? <span className="ml-1 text-red-600">*</span> : <span className="ml-1 text-xs font-normal text-slate-400">(optional)</span>}
      </span>
      {children}
      {helper && <span className="mt-1 block text-xs text-slate-500">{helper}</span>}
    </label>
  );
}

function formatDate(value) {
  return value ? String(value).slice(0, 10) : '';
}

function getCourseName(course) {
  return course.title || course.name || '';
}

function formatCourseOption(course) {
  return `${getCourseName(course)} — ${course.duration || 'Duration not set'} — ₹${course.fee ?? 0}`;
}

function findCourseForForm(form, courses) {
  return courses.find((course) => {
    const courseName = getCourseName(course).toLowerCase();
    return course._id === form.courseId || (form.course && courseName === form.course.toLowerCase());
  });
}

function getSelectedCourseValue(form, courses) {
  const selectedCourse = findCourseForForm(form, courses);
  if (selectedCourse) return selectedCourse._id;
  return form.course ? '__current__' : '';
}

function getCertificateEligibility(student) {
  const totalFee = student.totalFee || 0;
  const paidAmount = student.paidAmount || 0;
  const checks = {
    paymentCompleted: student.feeStatus === 'Paid' || (totalFee > 0 && paidAmount >= totalFee),
    attendanceOk: (student.attendancePercentage || 0) >= 80,
    examPassed: ['Passed', 'Completed'].includes(student.examStatus),
    courseCompleted: student.status === 'Completed'
  };

  return {
    checks,
    eligible: Object.values(checks).every(Boolean)
  };
}

function getFormCertificateStatus(form) {
  return getCertificateEligibility({
    ...form,
    totalFee: Number(form.totalFee || 0),
    paidAmount: 0,
    feeStatus: form.feeStatus,
    attendancePercentage: Number(form.attendancePercentage || 0)
  }).eligible
    ? 'Eligible'
    : 'Not Eligible';
}

function getEligibilityReason(student) {
  const { checks } = getCertificateEligibility(student);
  const reasons = [];
  if (!checks.paymentCompleted) reasons.push('Payment pending');
  if (!checks.attendanceOk) reasons.push('Attendance below 80%');
  if (!checks.examPassed) reasons.push('Exam not passed');
  if (!checks.courseCompleted) reasons.push('Course not completed');
  return reasons.join(', ');
}

function getCertificateId(student) {
  // Server-issued random number. The old record-id based format is only a fallback for old data.
  if (student.certificateId) return student.certificateId;
  return `DSCI-${String(student._id || student.phone || Date.now()).slice(-6).toUpperCase()}`;
}
