import React from 'react';
import InfoCard from '../components/InfoCard.jsx';
import StateBlock from '../components/StateBlock.jsx';

export default function Profile({ profile, loading }) {
  const student = profile?.student || {};
  const account = profile?.account || {};

  if (loading) return <StateBlock title="Loading profile..." />;

  return (
    <div className="page-stack">
      <section className="page-heading">
        <p className="eyebrow">Profile</p>
        <h2>Student Profile</h2>
        <p>Your profile is read-only in this portal.</p>
      </section>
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
    </div>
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
