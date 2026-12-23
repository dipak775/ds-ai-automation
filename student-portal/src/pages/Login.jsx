import React, { useState } from 'react';
import { loginStudent, normalizePhone } from '../api/studentApi.js';
import { takeLoginNotice } from '../auth/studentSession.js';

const institutePhone = String(import.meta.env.VITE_INSTITUTE_PHONE || '7679004777').replace(/\D/g, '');

export default function Login({ onLogin }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice] = useState(() => takeLoginNotice());

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanedPhone = normalizePhone(phone);
    if (cleanedPhone.length !== 10) return setError('Enter a valid 10-digit phone number.');
    if (!password) return setError('Password is required.');

    setSubmitting(true);
    setError('');
    try {
      const data = await loginStudent({ phone: cleanedPhone, password });
      setPassword('');
      onLogin(data);
    } catch (err) {
      setPassword('');
      setError(err.status === 401 ? 'Invalid phone or password.' : err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel">
        <div className="login-brand">
          <span className="brand-mark">DS</span>
          <div>
            <p>DS Computer Institute</p>
            <h1>Student Login</h1>
          </div>
        </div>
        <p className="login-copy">Access is provided by the Institute after your portal account is activated.</p>
        {notice ? <div className="form-notice" role="status">{notice}</div> : null}
        {error ? <div className="form-error" role="alert">{error}</div> : null}
        <form onSubmit={handleSubmit} className="login-form">
          <label>
            <span>Phone number</span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="10-digit phone number"
            />
          </label>
          <label>
            <span>Password</span>
            <div className="password-row">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button type="button" onClick={() => setShowPassword((visible) => !visible)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>
          <button type="submit" className="primary-action" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Login'}
          </button>
        </form>
        <p className="login-help">
          Forgot your password or cannot log in? Call or WhatsApp the Institute on <a href={`tel:${institutePhone}`}>{institutePhone}</a>.
        </p>
      </section>
    </main>
  );
}
