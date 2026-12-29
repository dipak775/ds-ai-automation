import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App.jsx';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const goodProfile = {
  student: { name: 'Rahul Saha', phoneMasked: '******3210', status: 'Active' },
  account: { status: 'Active', usingDefaultPassword: false }
};

// A tiny fake server: one handler per "METHOD /path". Anything not listed answers 404.
function fakeServer(overrides = {}, latencyMs = 0) {
  const calls = [];
  const routes = {
    'POST /auth/login': () => ({ token: 'token-1', student: { id: 's1', name: 'Rahul Saha' } }),
    'GET /profile': () => goodProfile,
    'GET /courses': () => ({ courses: [] }),
    'GET /insights': () => ({ attendancePercentage: 90, examsTaken: 0, recentAveragePercent: null, recentResults: [], weakChapters: [], tips: [] }),
    ...overrides
  };
  globalThis.fetch = vi.fn(async (url, options = {}) => {
    const path = new URL(url, 'http://test').pathname.replace('/api/v1/student', '');
    const key = `${options.method || 'GET'} ${path}`;
    const body = options.body ? JSON.parse(options.body) : {};
    calls.push({ key, body });
    if (latencyMs) await new Promise((resolve) => setTimeout(resolve, latencyMs));
    const handler = routes[key];
    if (!handler) return json(404, { message: 'Not found' });
    const result = await handler(body);
    return result instanceof Response ? result : json(200, result);
  });
  return calls;
}

function signIn(phone = '9876543210', password = 'Student123') {
  fireEvent.change(document.querySelector('input[type=tel]'), { target: { value: phone } });
  fireEvent.change(document.querySelector('input[type=password]'), { target: { value: password } });
  fireEvent.click(document.querySelector('button[type=submit]'));
}

describe('student portal, end to end with a fake server', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.location.hash = '';
  });
  afterEach(cleanup);

  it('logs in and shows the dashboard', async () => {
    fakeServer();
    render(<App />);
    signIn();
    expect(await screen.findByText('Welcome, Rahul Saha')).toBeTruthy();
    expect(screen.queryByText(/default password/i)).toBeNull();
  });

  it('a wrong password shows one clear message and stays on the login page', async () => {
    fakeServer({ 'POST /auth/login': () => json(401, { message: 'Invalid phone or password' }) });
    render(<App />);
    signIn('9876543210', 'WrongPass1');
    expect(await screen.findByText(/Invalid phone or password/)).toBeTruthy();
    expect(document.querySelector('input[type=tel]')).toBeTruthy();
  });

  it('the login page shows how to get help', () => {
    fakeServer();
    render(<App />);
    expect(document.querySelector('.login-help a').getAttribute('href')).toMatch(/^tel:\d{10}$/);
  });

  it('a student with the default password must change it before the portal opens', async () => {
    let isDefault = true;
    const calls = fakeServer({
      'GET /profile': () => ({ ...goodProfile, account: { status: 'Active', usingDefaultPassword: isDefault } }),
      'POST /auth/change-password': () => {
        isDefault = false;
        return { message: 'Password changed.', token: 'token-2' };
      }
    });
    render(<App />);
    signIn();
    expect(await screen.findByText(/please change your starting password/i)).toBeTruthy();
    expect(calls.some((call) => call.key === 'GET /courses')).toBe(false);
    const [current, next, confirm] = document.querySelectorAll('input[type=password]');
    fireEvent.change(current, { target: { value: 'Rahu@210' } });
    fireEvent.change(next, { target: { value: 'MyOwn2027pw' } });
    fireEvent.change(confirm, { target: { value: 'MyOwn2027pw' } });
    fireEvent.click(document.querySelector('button[type=submit]'));
    await waitFor(() => expect(screen.queryByText(/please change your starting password/i)).toBeNull());
    expect(calls.some((call) => call.key === 'GET /courses')).toBe(true);
  });

  it('shows an error when the API address is wrong and a web page comes back', async () => {
    fakeServer({ 'POST /auth/login': () => new Response('<!doctype html>', { status: 200 }) });
    render(<App />);
    signIn();
    expect(await screen.findByText(/did not send a valid reply/i)).toBeTruthy();
    expect(document.querySelector('input[type=tel]')).toBeTruthy();
  });

  it.each([
    ['empty answer', () => ({})],
    ['null answer', () => new Response('null', { status: 200, headers: { 'Content-Type': 'application/json' } })],
    ['arrays missing', () => ({ attendancePercentage: 50 })],
    ['arrays of the wrong type', () => ({ weakChapters: 'none', tips: { a: 1 }, attendancePercentage: 'x' })],
    ['server error', () => json(500, { message: 'boom' })],
    ['endpoint missing (older server)', () => json(404, { message: 'Not found' })]
  ])('the dashboard still opens when the progress answer is bad: %s', async (_name, insights) => {
    fakeServer({ 'GET /insights': insights });
    render(<App />);
    signIn();
    expect(await screen.findByText('Welcome, Rahul Saha')).toBeTruthy();
  });

  it('the dashboard opens even if the profile has no account details and courses are missing', async () => {
    fakeServer({ 'GET /profile': () => ({ student: { name: 'Rahul Saha' } }), 'GET /courses': () => ({}) });
    render(<App />);
    signIn();
    expect(await screen.findByText('Welcome, Rahul Saha')).toBeTruthy();
  });

  it('an expired login returns to the login page with an explanation', async () => {
    fakeServer({ 'GET /profile': () => json(401, { message: 'Unauthorized' }) });
    render(<App />);
    signIn();
    expect(await screen.findByText(/login expired/i)).toBeTruthy();
    expect(document.querySelector('input[type=tel]')).toBeTruthy();
  });

  it('changing the password keeps the student signed in and confirms it', async () => {
    const calls = fakeServer({ 'POST /auth/change-password': () => ({ message: 'Password changed. Other devices have been signed out.', token: 'token-2' }) });
    render(<App />);
    signIn();
    await screen.findByText('Welcome, Rahul Saha');
    window.location.hash = '#/profile';
    await screen.findByText('Student Profile');

    const fields = document.querySelectorAll('.login-form input');
    fireEvent.change(fields[0], { target: { value: 'Student123' } });
    fireEvent.change(fields[1], { target: { value: 'Brand9New77' } });
    fireEvent.change(fields[2], { target: { value: 'Brand9New77' } });
    fireEvent.click(document.querySelector('.login-form button[type=submit]'));

    expect(await screen.findByText(/Password changed/)).toBeTruthy();
    expect(calls.find((c) => c.key === 'POST /auth/change-password').body).toEqual({ currentPassword: 'Student123', newPassword: 'Brand9New77' });
    expect(JSON.parse(sessionStorage.getItem('ds_student_portal_session')).token).toBe('token-2');
  });

  it('changing the password still confirms with a slow server, while the page refreshes behind the form', async () => {
    const calls = fakeServer({ 'POST /auth/change-password': () => ({ message: 'Password changed. Other devices have been signed out.', token: 'token-2' }) }, 40);
    render(<App />);
    signIn();
    await screen.findByText('Welcome, Rahul Saha', {}, { timeout: 3000 });
    window.location.hash = '#/profile';
    await screen.findByText('Student Profile', {}, { timeout: 3000 });

    const fields = document.querySelectorAll('.login-form input');
    fireEvent.change(fields[0], { target: { value: 'Student123' } });
    fireEvent.change(fields[1], { target: { value: 'Brand9New77' } });
    fireEvent.change(fields[2], { target: { value: 'Brand9New77' } });
    fireEvent.click(document.querySelector('.login-form button[type=submit]'));

    expect(await screen.findByText(/Password changed/, {}, { timeout: 3000 })).toBeTruthy();
    // Wait until the page has finished refreshing behind the form, THEN check again: the message must not be a
    // flash that disappears (a real browser polls slowly and would miss it).
    await waitFor(() => expect(calls.filter((c) => c.key === 'GET /courses').length).toBe(2), { timeout: 3000 });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.queryByText(/Password changed/)).toBeTruthy();
    expect(document.querySelector('.login-form button[type=submit]').textContent).toBe('Change password');
    expect(calls.filter((c) => c.key === 'GET /profile').length).toBe(2);
    expect(JSON.parse(sessionStorage.getItem('ds_student_portal_session')).token).toBe('token-2');
    // the message is shown once and is not left behind for the next visit
    expect(sessionStorage.getItem('ds_student_portal_flash')).toBeNull();
  });

  it('the password form checks the new password before calling the server', async () => {
    const calls = fakeServer();
    render(<App />);
    signIn();
    await screen.findByText('Welcome, Rahul Saha');
    window.location.hash = '#/profile';
    await screen.findByText('Student Profile');

    const fill = (a, b, c) => {
      const fields = document.querySelectorAll('.login-form input');
      fireEvent.change(fields[0], { target: { value: a } });
      fireEvent.change(fields[1], { target: { value: b } });
      fireEvent.change(fields[2], { target: { value: c } });
      fireEvent.click(document.querySelector('.login-form button[type=submit]'));
    };
    fill('Student123', 'short1', 'short1');
    expect(await screen.findByText(/at least 8 characters/i, { selector: '.form-error' })).toBeTruthy();
    fill('Student123', 'Brand9New77', 'Different9New');
    expect(await screen.findByText(/do not match/i)).toBeTruthy();
    expect(calls.some((c) => c.key === 'POST /auth/change-password')).toBe(false);
  });
});
