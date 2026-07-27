import React from "react";

export default function FormCard({ title, children, onSubmit, submitLabel, onReset, isEditing, noValidate = false }) {
  return (
    <form onSubmit={onSubmit} noValidate={noValidate} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-ink">{title}</h3>
        {isEditing && (
          <button
            type="button"
            onClick={onReset}
            className="rounded-md bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200"
          >
            Cancel
          </button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      <button
        type="submit"
        className="mt-4 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
      >
        {submitLabel}
      </button>
    </form>
  );
}
