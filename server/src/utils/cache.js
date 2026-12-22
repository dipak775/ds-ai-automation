import { getRedis } from '../config/redis.js';

// Tiny read-through cache for expensive, read-only reports.
// Uses Redis when REDIS_URL is configured (shared by every API instance) and falls back to
// in-process memory otherwise. A cache problem never breaks the request: the data is just recomputed.

const memory = new Map();
const MAX_MEMORY_ENTRIES = 200;

export async function cached(key, ttlSeconds, compute) {
  const redisKey = `ds:cache:${key}`;
  const redis = getRedis();

  if (redis) {
    try {
      const hit = await redis.get(redisKey);
      if (hit) return JSON.parse(hit);
    } catch {
      // fall through to compute
    }
  } else {
    const entry = memory.get(key);
    if (entry && entry.expiresAt > Date.now()) return entry.value;
  }

  const value = await compute();

  if (redis) {
    redis.set(redisKey, JSON.stringify(value), 'EX', ttlSeconds).catch(() => {});
  } else {
    if (memory.size >= MAX_MEMORY_ENTRIES) memory.delete(memory.keys().next().value);
    memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }
  return value;
}

export async function invalidate(key) {
  memory.delete(key);
  const redis = getRedis();
  if (redis) await redis.del(`ds:cache:${key}`).catch(() => {});
}
