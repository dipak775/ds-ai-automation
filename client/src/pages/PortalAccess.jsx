import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import {
  createOrActivatePortalAccount,
  disablePortalAccount,
  resetPortalPassword,
  getStudentPortalSummary,
  grantEnrollment,
  revokeEnrollment
} from '../api/portalAccess.js';
import StatusBadge from '../components/StatusBadge.jsx';

const emptyAccountForm = { phone: '', initialPassword: '', confirmReady: false };
const emptyEnrollmentForm = {
  courseId: '',
  notesEnabled: true,
  examEnabled: true,
  accessStartDate: '',
  accessEndDate: ''
};

export default function PortalAccess() {
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [search, setSearch] = useState('');
  const [summary, setSummary] = useState(null);
  const [accountForm, setAccountForm] = useState(emptyAccountForm);
  const [enrollmentForm, setEnrollmentForm] = useState(emptyEnrollmentForm);
  const [showPassword, setShowPassword] = useState(false);
  const [disableConfirm, setDisableConfirm] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [tempPassword, setTempPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [submitting, setSubmitting] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    async function loadBaseData() {
      setLoading(true);
      setMessage({ type: '', text: '' });
      try {
        const [studentRows, courseRows] = await Promise.all([api('/students'), api('/courses')]);
        setStudents(studentRows);
        setCourses(courseRows.filter((course) => course.status !== 'Inactive' && course.active !== false));
      } catch (err) {
        setMessage({ type: 'error', text: err.message });
      } finally {
        setLoading(false);
      }
    }

    loadBaseData();
  }, []);

  const filteredStudents = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return students.slice(0, 50);
    return students
      .filter((student) => [student.name, student.phone, student.course].some((value) => String(value || '').toLowerCase().includes(term)))
      .slice(0, 50);
  }, [students, search]);

  const selectedStudent = students.find((student) => student._id === selectedStudentId) || null;
  const account = summary?.account || null;
  const enrollments = summary?.enrollments || [];

  async function loadSummary(studentId = selectedStudentId) {
    if (!studentId) {
      setSummary(null);
      return;
    }

    setSummaryLoading(true);
    setDisableConfirm(false);
    setResetConfirm(false);
    setTempPassword('');
    setCopied(false);
    setRevokeTarget(null);
    setRevokeReason('');
    try {
      const data = await getStudentPortalSummary(studentId);
      setSummary(data);
      setAccountForm({ ...emptyAccountForm, phone: data.account?.phoneNormalized || data.student?.phone || '' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSummaryLoading(false);
    }
  }

  function selectStudent(studentId) {
    setSelectedStudentId(studentId);
    setMessage({ type: '', text: '' });
    setEnrollmentForm(emptyEnrollmentForm);
    loadSummary(studentId);
  }

  function clearPasswordForm() {
    setAccountForm((current) => ({ ...current, initialPassword: '', confirmReady: false }));
    setShowPassword(false);
  }

  async function handleAccountSubmit(event) {
    event.preventDefault();
    if (!selectedStudentId) return;
    setMessage({ type: '', text: '' });

    if (!isValidPassword(accountForm.initialPassword)) {
      clearPasswordForm();
      setMessage({ type: 'error', text: 'Password must be at least 8 characters and include one letter and one number.' });
      return;
    }
    if (!accountForm.confirmReady) {
      setMessage({ type: 'error', text: 'Confirm that the password was provided securely before creating the account.' });
      return;
    }

    setSubmitting('account');
    try {
      await createOrActivatePortalAccount({
        studentId: selectedStudentId,
        phone: accountForm.phone,
        initialPassword: accountForm.initialPassword
      });
      clearPasswordForm();
      setMessage({ type: 'success', text: account ? 'Portal account reactivated.' : 'Portal account created.' });
      await loadSummary();
    } catch (err) {
      clearPasswordForm();
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
    }
  }

  // Makes a new temporary password. It is shown once here and is never stored in readable form.
  async function handleResetPassword(useDefault = false) {
    if (!selectedStudentId) return;
    if (resetConfirm !== (useDefault ? 'default' : 'random')) {
      setResetConfirm(useDefault ? 'default' : 'random');
      return;
    }
    setSubmitting('reset');
    setMessage({ type: '', text: '' });
    setCopied(false);
    try {
      const result = await resetPortalPassword(selectedStudentId, { useDefault });
      setTempPassword(result.password || '');
      setMessage({ type: 'success', text: 'Password reset. The student is signed out everywhere. Give them the new password below.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
      setResetConfirm(false);
    }
  }

  // New login without typing a password: the default one (first 4 letters of the name + @ + last 3 digits of the phone).
  async function handleCreateWithDefault() {
    if (!selectedStudentId) return;
    setSubmitting('account');
    setMessage({ type: '', text: '' });
    setCopied(false);
    try {
      const result = await createOrActivatePortalAccount({ studentId: selectedStudentId, phone: accountForm.phone, useDefault: true });
      await loadSummary(); // reloading clears the password box, so show the password after it
      setTempPassword(result.password || '');
      setMessage({ type: 'success', text: 'Login created with the default password. Tell the student the password below.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
    }
  }

  async function copyTempPassword() {
    try {
      await navigator.clipboard.writeText(tempPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function handleDisableAccount() {
    if (!selectedStudentId || !disableConfirm) {
      setDisableConfirm(true);
      return;
    }

    setSubmitting('disable');
    setMessage({ type: '', text: '' });
    try {
      await disablePortalAccount(selectedStudentId);
      setMessage({ type: 'success', text: 'Portal account disabled.' });
      await loadSummary();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
      setDisableConfirm(false);
    }
  }

  async function handleGrantEnrollment(event) {
    event.preventDefault();
    if (!selectedStudentId) return;
    setMessage({ type: '', text: '' });

    if (!enrollmentForm.courseId) {
      setMessage({ type: 'error', text: 'Select a course before granting access.' });
      return;
    }
    if (enrollmentForm.accessStartDate && enrollmentForm.accessEndDate && enrollmentForm.accessEndDate <= enrollmentForm.accessStartDate) {
      setMessage({ type: 'error', text: 'Access end date must be after start date.' });
      return;
    }

    setSubmitting('enrollment');
    try {
      await grantEnrollment({
        studentId: selectedStudentId,
        courseId: enrollmentForm.courseId,
        notesEnabled: enrollmentForm.notesEnabled,
        examEnabled: enrollmentForm.examEnabled,
        accessStartDate: enrollmentForm.accessStartDate,
        accessEndDate: enrollmentForm.accessEndDate
      });
      setEnrollmentForm(emptyEnrollmentForm);
      setMessage({ type: 'success', text: 'Course access saved.' });
      await loadSummary();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
    }
  }

  async function handleRevokeEnrollment() {
    if (!revokeTarget) return;

    setSubmitting('revoke');
    setMessage({ type: '', text: '' });
    try {
      await revokeEnrollment(revokeTarget.id, revokeReason);
      setMessage({ type: 'success', text: 'Course access revoked.' });
      setRevokeTarget(null);
      setRevokeReason('');
      await loadSummary();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting('');
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-2xl font-bold text-ink">Student Portal Access</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Portal accounts and course access are controlled manually by Admin. Payment status is shown for context only and does not automatically control portal access.
        </p>
      </section>

      {message.text && (
        <div className={`rounded-md px-3 py-2 text-sm ${message.type === 'success' ? 'bg-teal-50 text-teal-800' : 'bg-red-50 text-red-700'}`}>
          {message.text}
        </div>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-slate-700">Search student</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, phone, or current course" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-slate-700">Select student</span>
            <select value={selectedStudentId} disabled={loading} onChange={(event) => selectStudent(event.target.value)}>
              <option value="">{loading ? 'Loading students...' : 'Choose a student'}</option>
              {filteredStudents.map((student) => (
                <option key={student._id} value={student._id}>
                  {student.name} - {student.phone} - {student.course || 'No course'}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {selectedStudent && (
        <section className="grid gap-4 lg:grid-cols-4">
          <InfoCard label="Student" value={selectedStudent.name} />
          <InfoCard label="Phone" value={selectedStudent.phone} />
          <InfoCard label="Current course" value={selectedStudent.course || 'Not set'} />
          <InfoCard label="Fee status" value={selectedStudent.feeStatus || 'Pending'} note="Information only" />
        </section>
      )}

      {summaryLoading ? <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">Loading portal details...</div> : null}

      {summary && (
        <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-ink">Portal Account</h3>
                <p className="text-sm text-slate-500">Password is never shown after submission.</p>
              </div>
              {account ? <StatusBadge>{account.status}</StatusBadge> : <StatusBadge>No Account</StatusBadge>}
            </div>

            {account ? (
              <div className="mb-4 grid gap-3 rounded-md bg-slate-50 p-3 text-sm">
                <InfoLine label="Normalized phone" value={account.phoneNormalized} />
                <InfoLine label="Last login" value={formatDateTime(account.lastLoginAt) || 'Never'} />
              </div>
            ) : null}

            {account?.status === 'Active' ? (
              <div className="space-y-3">
                {tempPassword && (
                  <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
                    <p className="font-semibold text-ink">Password for this student (shown only once)</p>
                    <p className="mt-2 flex flex-wrap items-center gap-3">
                      <code className="rounded bg-white px-3 py-1.5 font-mono text-base font-bold tracking-wider text-ink">{tempPassword}</code>
                      <button type="button" onClick={copyTempPassword} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </p>
                    <p className="mt-2 text-xs text-slate-600">Tell the student this password. They can change it from Profile after logging in. Once you leave this page it cannot be shown again.</p>
                  </div>
                )}
                {account?.usingDefaultPassword && !tempPassword && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">This student has not changed the default password yet.</p>}
                {resetConfirm && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">This signs the student out everywhere. Click the same button again to confirm.</p>}
                <button
                  type="button"
                  disabled={submitting === 'reset'}
                  onClick={() => handleResetPassword(false)}
                  className="mr-3 rounded-md bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60"
                >
                  {submitting === 'reset' && resetConfirm !== 'default' ? 'Resetting...' : 'Reset Password'}
                </button>
                <button
                  type="button"
                  disabled={submitting === 'reset'}
                  onClick={() => handleResetPassword(true)}
                  className="mr-3 rounded-md bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-60"
                >
                  Reset to default password
                </button>
                {disableConfirm && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">Click Disable again to confirm.</p>}
                <button
                  type="button"
                  disabled={submitting === 'disable'}
                  onClick={handleDisableAccount}
                  className="rounded-md bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                >
                  {submitting === 'disable' ? 'Disabling...' : 'Disable Account'}
                </button>
              </div>
            ) : (
              <AccountForm
                onUseDefault={handleCreateWithDefault}
                account={account}
                form={accountForm}
                setForm={setAccountForm}
                showPassword={showPassword}
                setShowPassword={setShowPassword}
                submitting={submitting === 'account'}
                onSubmit={handleAccountSubmit}
              />
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-lg font-bold text-ink">Grant or Regrant Course Access</h3>
            <p className="mt-1 text-sm text-slate-500">Enrollment controls learning authorization. Payment is not an access switch.</p>
            <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={handleGrantEnrollment}>
              <Field label="Course" required>
                <select value={enrollmentForm.courseId} onChange={(event) => setEnrollmentForm({ ...enrollmentForm, courseId: event.target.value })}>
                  <option value="">Select course</option>
                  {courses.map((course) => (
                    <option key={course._id} value={course._id}>
                      {course.title || course.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid gap-2 rounded-md border border-slate-200 p-3">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input className="w-auto" type="checkbox" checked={enrollmentForm.notesEnabled} onChange={(event) => setEnrollmentForm({ ...enrollmentForm, notesEnabled: event.target.checked })} />
                  Notes access
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input className="w-auto" type="checkbox" checked={enrollmentForm.examEnabled} onChange={(event) => setEnrollmentForm({ ...enrollmentForm, examEnabled: event.target.checked })} />
                  Exam access
                </label>
              </div>
              <Field label="Access start date">
                <input type="date" value={enrollmentForm.accessStartDate} onChange={(event) => setEnrollmentForm({ ...enrollmentForm, accessStartDate: event.target.value })} />
              </Field>
              <Field label="Access end date">
                <input type="date" value={enrollmentForm.accessEndDate} onChange={(event) => setEnrollmentForm({ ...enrollmentForm, accessEndDate: event.target.value })} />
              </Field>
              <button type="submit" disabled={submitting === 'enrollment'} className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 md:col-span-2">
                {submitting === 'enrollment' ? 'Saving access...' : 'Save Course Access'}
              </button>
            </form>
          </section>
        </div>
      )}

      {summary && (
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-lg font-bold text-ink">Current Enrollments</h3>
              <p className="text-sm text-slate-500">Revoking access keeps the record for history.</p>
            </div>
            <StatusBadge>{summary.accessAuthority} controls access</StatusBadge>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3">Exam</th>
                  <th className="px-4 py-3">Start</th>
                  <th className="px-4 py-3">End</th>
                  <th className="px-4 py-3">Granted</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.length === 0 ? (
                  <tr><td className="px-4 py-8 text-center text-slate-500" colSpan={8}>No enrollments yet.</td></tr>
                ) : enrollments.map((enrollment) => (
                  <tr key={enrollment.id}>
                    <td className="px-4 py-3 font-medium text-ink">{enrollment.course?.title || enrollment.course?.name || 'Course'}</td>
                    <td className="px-4 py-3"><StatusBadge>{enrollment.status}</StatusBadge></td>
                    <td className="px-4 py-3">{enrollment.notesEnabled ? 'Enabled' : 'Disabled'}</td>
                    <td className="px-4 py-3">{enrollment.examEnabled ? 'Enabled' : 'Disabled'}</td>
                    <td className="px-4 py-3">{formatDate(enrollment.accessStartDate) || '-'}</td>
                    <td className="px-4 py-3">{formatDate(enrollment.accessEndDate) || '-'}</td>
                    <td className="px-4 py-3">{formatDate(enrollment.grantedAt) || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      {enrollment.status === 'Active' ? (
                        <button type="button" onClick={() => setRevokeTarget(enrollment)} className="rounded-md bg-red-50 px-3 py-1.5 font-medium text-red-700 hover:bg-red-100">
                          Revoke
                        </button>
                      ) : <span className="text-slate-400">No action</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {revokeTarget && (
        <section className="rounded-lg border border-red-100 bg-red-50 p-4 shadow-sm">
          <h3 className="text-lg font-bold text-red-800">Confirm Revoke Access</h3>
          <p className="mt-1 text-sm text-red-700">This revokes access to {revokeTarget.course?.title || 'the selected course'} without deleting the record.</p>
          <label className="mt-3 block">
            <span className="mb-1 block text-sm font-semibold text-red-800">Revoke reason (optional)</span>
            <textarea value={revokeReason} maxLength={500} onChange={(event) => setRevokeReason(event.target.value)} />
          </label>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={submitting === 'revoke'} onClick={handleRevokeEnrollment} className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60">
              {submitting === 'revoke' ? 'Revoking...' : 'Confirm Revoke'}
            </button>
            <button type="button" onClick={() => { setRevokeTarget(null); setRevokeReason(''); }} className="rounded-md bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

function AccountForm({ account, form, setForm, showPassword, setShowPassword, submitting, onSubmit, onUseDefault }) {
  return (
    <form className="grid gap-3" onSubmit={onSubmit}>
      <Field label="Portal phone" required>
        <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
      </Field>
      <Field label={account ? 'New password' : 'Initial password'} required>
        <div className="flex gap-2">
          <input
            type={showPassword ? 'text' : 'password'}
            value={form.initialPassword}
            minLength={8}
            autoComplete="new-password"
            onChange={(event) => setForm({ ...form, initialPassword: event.target.value })}
          />
          <button type="button" onClick={() => setShowPassword(!showPassword)} className="shrink-0 rounded-md bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200">
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
        <span className="mt-1 block text-xs text-slate-500">Minimum 8 characters with one letter and one number.</span>
      </Field>
      <label className="flex items-start gap-2 rounded-md border border-slate-200 p-3 text-sm text-slate-700">
        <input className="mt-1 w-auto" type="checkbox" checked={form.confirmReady} onChange={(event) => setForm({ ...form, confirmReady: event.target.checked })} />
        <span>I confirm this password was provided securely and should be set now.</span>
      </label>
      <button type="submit" disabled={submitting} className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
        {submitting ? 'Saving...' : account ? 'Reactivate / Reset Password' : 'Create Portal Account'}
      </button>
      {!account && (
        <button type="button" disabled={submitting} onClick={onUseDefault} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          Create with default password instead
        </button>
      )}
    </form>
  );
}

function InfoCard({ label, value, note }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-ink">{value || '-'}</p>
      {note ? <p className="mt-1 text-xs text-slate-500">{note}</p> : null}
    </article>
  );
}

function InfoLine({ label, value }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-ink">{value || '-'}</span>
    </div>
  );
}

function Field({ label, required = false, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-700">
        {label}
        {required ? <span className="ml-1 text-red-600">*</span> : <span className="ml-1 text-xs font-normal text-slate-400">(optional)</span>}
      </span>
      {children}
    </label>
  );
}

function isValidPassword(password) {
  return String(password || '').length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

function formatDate(value) {
  return value ? String(value).slice(0, 10) : '';
}

function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString();
}
