import { getRedis } from '../config/redis.js';

const memory = new Map();
const sweeper = setInterval(() => {
  const now = Date.now();
  for (const [key, value] of memory) if (value.resetAt <= now) memory.delete(key);
}, 60 * 1000);
sweeper.unref?.();

// Atomic "increment and read TTL". Returns { count, resetInMs }.
async function hit(key, windowMs) {
  const redis = getRedis();
  if (redis) {
    try {
      const redisKey = `ds:${key}`;
      const result = await redis.multi().incr(redisKey).pttl(redisKey).exec();
      const count = Number(result?.[0]?.[1]);
      let ttl = Number(result?.[1]?.[1]);
      if (!Number.isFinite(count)) throw new Error('bad redis reply');
      if (!(ttl > 0)) {
        await redis.pexpire(redisKey, windowMs);
        ttl = windowMs;
      }
      return { count, resetInMs: ttl };
    } catch {
      // fall through to memory
    }
  }

  const now = Date.now();
  const current = memory.get(key);
  if (!current || current.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowMs });
    return { count: 1, resetInMs: windowMs };
  }
  current.count += 1;
  return { count: current.count, resetInMs: current.resetAt - now };
}

async function peek(key) {
  const redis = getRedis();
  if (redis) {
    try {
      const [value, ttl] = await Promise.all([redis.get(`ds:${key}`), redis.pttl(`ds:${key}`)]);
      return { count: Number(value) || 0, resetInMs: Math.max(Number(ttl) || 0, 0) };
    } catch {
      // fall through
    }
  }
  const current = memory.get(key);
  if (!current || current.resetAt <= Date.now()) return { count: 0, resetInMs: 0 };
  return { count: current.count, resetInMs: current.resetAt - Date.now() };
}

async function remove(key) {
  const redis = getRedis();
  if (redis) await redis.del(`ds:${key}`).catch(() => {});
  memory.delete(key);
}

export function clientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * Fixed-window request limiter. keyFn lets callers limit per user instead of per IP.
 */
export function rateLimit({ name = 'rl', windowMs, max, message, keyFn = clientIp, perPath = false }) {
  return async function rateLimitMiddleware(req, res, next) {
    const subject = keyFn(req);
    const path = perPath ? `:${req.originalUrl.split('?')[0]}` : '';
    const { count, resetInMs } = await hit(`rl:${name}:${subject}${path}`, windowMs);

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(max - count, 0)));
    if (count > max) {
      res.setHeader('Retry-After', String(Math.ceil(resetInMs / 1000)));
      return res.status(429).json({ message });
    }
    return next();
  };
}

/**
 * Failed-login tracking. Counters are keyed by (ip + account) and by account, so an attacker
 * cannot lock a victim out from other IPs the way a plain per-account lock would allow.
 */
export async function failureCount(key) {
  return (await peek(`fail:${key}`)).count;
}

export async function recordFailure(key, windowMs) {
  return hit(`fail:${key}`, windowMs);
}

export async function clearFailures(key) {
  await remove(`fail:${key}`);
}
