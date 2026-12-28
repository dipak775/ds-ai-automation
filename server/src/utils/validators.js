import { httpError } from './pick.js';

// Linear-time patterns only (no nested quantifiers) so validation itself cannot be abused for ReDoS.
const EMAIL_PATTERN = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[^\s@<>]{2,24}$/;
// Control characters are exactly what this pattern is meant to remove from user text.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0009\u000b-\u001f\u007f]/g;
const ANGLE_BRACKETS = /[<>]/g;

export function isEmail(value) {
  const text = String(value || '').trim();
  return text.length <= 254 && EMAIL_PATTERN.test(text);
}

// Plain text for names, messages, notes. Strips control characters and angle brackets so stored
// values stay safe even if some future screen forgets to escape them.
export function cleanText(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS, ' ').replace(ANGLE_BRACKETS, ' ').trim().slice(0, maxLength);
}

export function phoneDigits(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function isPhone(value) {
  return /^\d{10}$/.test(phoneDigits(value));
}

// Allow only http(s) URLs or same-site absolute paths. "//evil.com/x.png" (protocol-relative)
// and "javascript:" style values are rejected.
export function cleanImageReference(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.length > 500 || /[\s\\]/.test(text) || text.includes('..')) return '';
  if (text.startsWith('//')) return '';
  if (text.startsWith('/')) return text;
  try {
    const url = new URL(text);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
}

const MAX_PHOTO_DATA_URL = 450_000; // about 330 KB of image data
const PHOTO_PREFIX = /^data:image\/(png|jpe?g|webp);base64,/;

export function validatePhotoUrl(value) {
  const text = String(value || '').trim();
  if (!text) return '';

  const prefix = PHOTO_PREFIX.exec(text);
  if (prefix) {
    if (text.length > MAX_PHOTO_DATA_URL) throw httpError(400, 'Photo is too large. Use an image under 300 KB.');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text.slice(prefix[0].length))) throw httpError(400, 'Photo data is not valid');
    return text;
  }

  const reference = cleanImageReference(text);
  if (!reference) throw httpError(400, 'Photo must be a PNG, JPG or WebP image under 300 KB, or an https link');
  return reference;
}

export function requireString(value, label, { max = 200, min = 1 } = {}) {
  if (typeof value !== 'string') throw httpError(400, `${label} must be text`);
  const text = value.trim();
  if (text.length < min || text.length > max) throw httpError(400, `${label} must be ${min}-${max} characters`);
  return text;
}

export function enumOrThrow(value, allowed, label) {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string' || !allowed.includes(value)) throw httpError(400, `Invalid ${label}`);
  return value;
}
