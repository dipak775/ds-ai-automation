export function pick(source, fields) {
  const result = {};
  if (!source || typeof source !== 'object') return result;
  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(source, field) && source[field] !== undefined) {
      result[field] = source[field];
    }
  }
  return result;
}

export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
