import { normalizePhone } from './studentPortalSerializers.js';

// The starting password for a new student login:
//   first 4 letters of the name (first letter capital) + "@" + last 3 digits of the phone number
//   "Rahul Saha", 9876543210  ->  Rahu@210
// Always at least 8 characters with a letter and a number, so it passes the normal password rule.
// Names with fewer than 4 English letters (or none, for example a Bangla-only name) are filled up with "dsci".
const FILLER = 'dsci';

export function buildDefaultPassword(name, phone) {
  const digits = normalizePhone(phone);
  if (!digits) return '';

  const letters = String(name || '').normalize('NFKD').replace(/[^A-Za-z]/g, '');
  let prefix = letters.slice(0, 4);
  if (prefix.length < 4) prefix += FILLER.slice(0, 4 - prefix.length);
  prefix = prefix.charAt(0).toUpperCase() + prefix.slice(1).toLowerCase();

  return `${prefix}@${digits.slice(-3)}`;
}
