// Search input comes straight from query strings. Always treat it as a literal string:
// escape every regex metacharacter and cap the length, so a caller can never inject a
// pattern (ReDoS such as (a+)+$) or an operator object.

const MAX_SEARCH_LENGTH = 80;

export function escapeRegex(value, max = MAX_SEARCH_LENGTH) {
  return String(value ?? '')
    .trim()
    .slice(0, max)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function safeRegex(value, flags = 'i', max = MAX_SEARCH_LENGTH) {
  return new RegExp(escapeRegex(value, max), flags);
}

export function exactRegex(value, flags = 'i', max = 200) {
  return new RegExp(`^${escapeRegex(value, max)}$`, flags);
}
