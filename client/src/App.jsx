import React from "react";
import { useEffect, useMemo, useState } from 'react';
import { api, clearSession, getToken, getUser, setSession, subscribeToAuthChange } from './api/client.js';
import AiTools from './pages/AiTools.jsx';
import CertificateReport from './pages/CertificateReport.jsx';
import Courses from './pages/Courses.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Leads from './pages/Leads.jsx';
import Login from './pages/Login.jsx';
import FeeReminders from './pages/FeeReminders.jsx';
import Payments from './pages/Payments.jsx';
import Reports from './pages/Reports.jsx';
import Results from './pages/Results.jsx';
import SharedCurriculum from './pages/SharedCurriculum.jsx';
import Students from './pages/Students.jsx';
import Testimonials from './pages/Testimonials.jsx';
import VerifyCertificate from './pages/VerifyCertificate.jsx';

const navItems = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'courses', label: 'Courses' },
  { id: 'learning-content', label: 'Learning Content' },
  { id: 'testimonials', label: 'Testimonials' },
  { id: 'leads', label: 'Leads' },
  { id: 'students', label: 'Students' },
  { id: 'results', label: 'Exam Results' },
  { id: 'payments', label: 'Payments' },
  { id: 'reminders', label: 'Fee Reminders' },
  { id: 'reports', label: 'Student Reports' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'ai', label: 'AI Tools' }
];

export default function App() {
  const [user, setUser] = useState(getUser());
  const [active, setActive] = useState('dashboard');
  const verificationMatch = window.location.pathname.match(/^\/verify-certificate\/([^/]+)$/);

  useEffect(() => {
    if (!getToken()) setUser(null);
    return subscribeToAuthChange(() => setUser(getToken() ? getUser() : null));
  }, []);

  const page = useMemo(() => {
    if (active === 'courses') return <Courses />;
    if (active === 'learning-content') return <SharedCurriculum />;
    if (active === 'testimonials') return <Testimonials />;
    if (active === 'leads') return <Leads />;
    if (active === 'students') return <Students />;
    if (active === 'results') return <Results />;
    if (active === 'payments') return <Payments />;
    if (active === 'reminders') return <FeeReminders />;
    if (active === 'reports') return <Reports />;
    if (active === 'certificates') return <CertificateReport />;
    if (active === 'ai') return <AiTools />;
    return <Dashboard onNavigate={setActive} />;
  }, [active]);

  async function handleLogin(credentials) {
    const session = await api('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(credentials)
    });
    setSession(session);
    setUser(session.user);
  }

  async function handleLogout() {
    // Ask the server to revoke this session's token first, then clear it locally (best effort).
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // offline or already expired: still log out locally
    }
    clearSession();
    setUser(null);
  }

  if (verificationMatch) return <VerifyCertificate certificateId={verificationMatch[1]} />;

  if (!user) return <Login onLogin={handleLogin} />;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="bg-ink px-4 py-4 text-white lg:fixed lg:inset-y-0 lg:w-72 lg:px-6">
        <div className="flex items-center justify-between lg:block">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-200">DS Institute</p>
            <h1 className="mt-1 text-xl font-bold leading-tight">AI Automation</h1>
          </div>
          <button
            onClick={handleLogout}
            className="rounded-md bg-white/10 px-3 py-2 text-sm font-medium hover:bg-white/20 lg:mt-8"
          >
            Logout
          </button>
        </div>
        <nav className="mt-5 flex gap-2 overflow-x-auto lg:block lg:space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActive(item.id)}
              className={`whitespace-nowrap rounded-md px-4 py-2 text-left text-sm font-medium lg:w-full ${
                active === item.id ? 'bg-brand text-white' : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="w-full px-4 py-6 sm:px-6 lg:ml-72 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-col gap-2 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm text-slate-500">Welcome back, {user.name}</p>
              <h2 className="text-2xl font-bold text-ink">DS Computer Institute</h2>
            </div>
          </div>
          {page}
        </div>
      </main>
    </div>
  );
}
