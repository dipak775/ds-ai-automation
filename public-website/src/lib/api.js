const API_BASE_URL = String(import.meta.env.VITE_PUBLIC_API_BASE_URL || '/api/v1/public').replace(/\/+$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message = payload?.message || 'Request failed. Please try again.';
    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload?.data ?? payload;
}

export function getCourses() {
  return request('/courses');
}

export function getFeaturedCourses() {
  return request('/courses/featured');
}

export function getCourse(slug) {
  return request(`/courses/${encodeURIComponent(slug)}`);
}

export function getTestimonials() {
  return request('/testimonials');
}

export function getSettings() {
  return request('/settings');
}

export function submitEnquiry(data) {
  return request('/enquiries', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function submitDemoBooking(data) {
  return request('/demo-bookings', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function submitAdmission(data) {
  return request('/admissions', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function getChatStart(language = 'en') {
  return request(`/chat/start?lang=${encodeURIComponent(language)}`);
}

export function sendChatMessage(message, language = 'en') {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({ message, language }),
  });
}
