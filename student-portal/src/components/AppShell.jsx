import React, { useState } from 'react';

const navItems = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'courses', label: 'My Courses' },
  { id: 'shared-curriculum', label: 'Shared Curriculum', views: ['shared-curriculum', 'shared-course', 'shared-subject', 'shared-chapter', 'shared-notes', 'shared-note', 'shared-questions', 'shared-question'] },
  { id: 'results', label: 'My Results' },
  { id: 'profile', label: 'Profile' }
];

export default function AppShell({ children, route, student, onNavigate, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);

  function handleNavigate(view) {
    setMenuOpen(false);
    onNavigate(view);
  }

  return (
    <div className="portal-layout">
      <aside className={`portal-sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand-block">
          <span className="brand-mark">DS</span>
          <div>
            <p>DS Computer Institute</p>
            <strong>Student Portal</strong>
          </div>
        </div>
        <nav className="portal-nav" aria-label="Student portal">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={(item.views || [item.id]).includes(route.view) ? 'active' : ''}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="portal-main">
        <header className="portal-header">
          <button type="button" className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen}>
            Menu
          </button>
          <div>
            <p className="header-eyebrow">Welcome</p>
            <h1>{student?.name || 'Student'}</h1>
          </div>
          <button type="button" className="logout-button" onClick={onLogout}>
            Logout
          </button>
        </header>
        <main className="content-wrap">{children}</main>
      </div>
    </div>
  );
}
