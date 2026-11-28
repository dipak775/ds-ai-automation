import { httpError } from '../utils/pick.js';

// Rejects request bodies that try to smuggle MongoDB operators ({"$gt": ""}) or prototype
// pollution keys. Legitimate forms never send keys starting with "$".
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 12;

function inspect(value, depth) {
  if (depth > MAX_DEPTH) throw httpError(400, 'Request body is nested too deeply');
  if (Array.isArray(value)) {
    for (const item of value) inspect(item, depth + 1);
    return;
  }
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || FORBIDDEN_KEYS.has(key)) throw httpError(400, 'Invalid request body');
      inspect(value[key], depth + 1);
    }
  }
}

export function sanitizeInput(req, res, next) {
  inspect(req.body, 0);
  inspect(req.params, 0);
  next();
}
