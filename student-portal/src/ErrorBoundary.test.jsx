import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ErrorBoundary from './ErrorBoundary.jsx';

function Boom() {
  throw new Error('Cannot read properties of undefined');
}

describe('ErrorBoundary', () => {
  afterEach(cleanup);

  it('shows a readable message with the error text instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByRole('alert').textContent).toContain('Something went wrong');
    expect(screen.getByRole('alert').textContent).toContain('Cannot read properties of undefined');
    expect(screen.getByText('Reload page')).toBeTruthy();
  });

  it('renders the app normally when nothing is wrong', () => {
    render(<ErrorBoundary><p>All good</p></ErrorBoundary>);
    expect(screen.getByText('All good')).toBeTruthy();
  });
});
