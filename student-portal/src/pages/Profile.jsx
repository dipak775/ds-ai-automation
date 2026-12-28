import React, { useEffect, useRef, useState } from 'react';
import { changePassword } from '../api/studentApi.js';
import { takeFlash } from '../auth/studentSession.js';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Profile({ profile, loading }) {
  const student = profile?.student || {};
  const account = profile?.account || {};
  // Shown once after a password change (the portal reloads its data with the new login).
  const [success, setSuccess] = useState(() => takeFlash());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  if (loading) return <StateBlock title="Loading profile..." />;

  return (
    <div className="page-stack">
      <section className="page-heading">
        <p className="eyebrow">Profile</p>
        <h2>Student Profile</h2>
        <p>Your details can only be changed by the Institute. You can change your own password below.</p>
      </section>
      {success ? <div className="form-success" role="status">{success}</div> : null}
      <InfoCard title="Student details">
        <dl className="detail-grid">
          <Detail label="Name" value={student.name} />
          <Detail label="Phone" value={student.phoneMasked} />
          <Detail label="Email" value={student.email || '-'} />
          <Detail label="Student status" value={student.status || '-'} />
          <Detail label="Portal status" value={account.status || '-'} />
          <Detail label="Last login" value={formatDate(account.lastLoginAt)} />
        </dl>
      </InfoCard>
      <InfoCard title="Change password">
        <PasswordForm
          onChanged={(message) => {
            // If this page is still on screen it shows the message itself and the stored copy is removed so it
            // cannot reappear on the next visit. If the page was rebuilt meanwhile, the new page shows the stored copy.
            if (!mounted.current) return;
            takeFlash();
            setSuccess(message);
          }}
        />
      </InfoCard>
    </div>
  );
}

function PasswordForm({ onChanged }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) {
      return setError('New password must be at least 8 characters and include a letter and a number.');
    }
    if (next !== confirm) return setError('The two new passwords do not match.');
    if (next === current) return setError('New password must be different from your current password.');

    setSubmitting(true);
    try {
      const result = await changePassword({ currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      setConfirm('');
      onChanged?.(result?.message || 'Password changed.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="login-form" onSubmit={submit}>
      {error ? <div className="form-error" role="alert">{error}</div> : null}
      <label>
        <span>Current password</span>
        <input type={show ? 'text' : 'password'} autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
      </label>
      <label>
        <span>New password</span>
        <input type={show ? 'text' : 'password'} autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} />
      </label>
      <label>
        <span>Confirm new password</span>
        <input type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
      </label>
      <p className="small-text">At least 8 characters, with a letter and a number. Changing it signs you out on other devices.</p>
      <div className="action-row">
        <button type="button" className="secondary-action" onClick={() => setShow((visible) => !visible)}>{show ? 'Hide passwords' : 'Show passwords'}</button>
        <button type="submit" className="primary-action compact" disabled={submitting || !current || !next || !confirm}>
          {submitting ? 'Saving...' : 'Change password'}
        </button>
      </div>
    </form>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value || '-'}</dd>
    </div>
  );
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString();
}
