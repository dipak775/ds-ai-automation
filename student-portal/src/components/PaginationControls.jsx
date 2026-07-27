import React from 'react';

export default function PaginationControls({ page, totalPages, hasPreviousPage, hasNextPage, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;

  return (
    <div className="pagination-row" aria-label="Pagination">
      <button type="button" className="secondary-action" disabled={!hasPreviousPage} onClick={() => onPageChange(page - 1)}>
        Previous
      </button>
      <span>Page {page} of {totalPages}</span>
      <button type="button" className="secondary-action" disabled={!hasNextPage} onClick={() => onPageChange(page + 1)}>
        Next
      </button>
    </div>
  );
}
