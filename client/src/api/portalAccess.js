import { api } from './client.js';

export function listPortalAccounts(params = {}) {
  return api(`/v1/admin/portal-accounts${toQuery(params)}`);
}

export function getStudentPortalSummary(studentId) {
  return api(`/v1/admin/portal-accounts/students/${studentId}`);
}

export function createOrActivatePortalAccount(payload) {
  return api('/v1/admin/portal-accounts', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function disablePortalAccount(studentId) {
  return api(`/v1/admin/portal-accounts/${studentId}/disable`, {
    method: 'PATCH',
    body: JSON.stringify({})
  });
}

export function resetPortalPassword(studentId, { useDefault = false } = {}) {
  return api(`/v1/admin/portal-accounts/${studentId}/reset-password`, {
    method: 'POST',
    body: JSON.stringify(useDefault ? { useDefault: true } : {})
  });
}

export function grantEnrollment(payload) {
  return api('/v1/admin/enrollments', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function revokeEnrollment(enrollmentId, revokeReason = '') {
  return api(`/v1/admin/enrollments/${enrollmentId}/revoke`, {
    method: 'PATCH',
    body: JSON.stringify({ revokeReason })
  });
}

function toQuery(params) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : '';
}
