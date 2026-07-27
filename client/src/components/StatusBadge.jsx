import React from "react";

export default function StatusBadge({ children }) {
  return (
    <span className="inline-flex rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-brand">
      {children}
    </span>
  );
}
