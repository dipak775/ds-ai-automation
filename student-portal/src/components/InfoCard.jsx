import React from 'react';

export default function InfoCard({ title, children, action }) {
  return (
    <article className="info-card">
      <div className="info-card-heading">
        <h3>{title}</h3>
        {action}
      </div>
      {children}
    </article>
  );
}
