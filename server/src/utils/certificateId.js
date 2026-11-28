import crypto from 'node:crypto';

// Unambiguous alphabet (no 0/O, 1/I/L). 12 symbols ~ 58 bits: not guessable or enumerable.
const ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';

export function generateCertificateId() {
  const bytes = crypto.randomBytes(12);
  const chars = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
  return `DSC-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export const CERTIFICATE_ID_PATTERN = /^DSC-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
// Certificates printed before random IDs existed: DSCI- plus 6 hex characters of the record id.
export const LEGACY_CERTIFICATE_ID_PATTERN = /^DSCI-[0-9A-F]{6}$/;

export function maskName(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part[0]}***`)
    .join(' ');
}
