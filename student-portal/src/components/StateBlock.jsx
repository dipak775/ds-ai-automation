import React from 'react';

export default function StateBlock({ title, text, action }) {
  return (
    <div className="state-block">
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {action ? <div className="state-action">{action}</div> : null}
    </div>
  );
}
