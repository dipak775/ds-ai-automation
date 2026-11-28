import Redis from 'ioredis';

// Redis is OPTIONAL. When REDIS_URL is set, rate limits and login-failure counters are shared
// across every API instance and survive restarts. When it is missing or Redis is down, the
// app transparently falls back to in-memory counters so users are never locked out by an outage.

let client = null;
let warned = false;

export function getRedis() {
  const url = process.env.REDIS_URL;
  if (!url) return null;

  if (!client) {
    client = new Redis(url, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 5000,
      retryStrategy: (times) => Math.min(times * 300, 5000)
    });
    client.on('error', (error) => {
      if (!warned) {
        warned = true;
        console.warn(`Redis unavailable, using in-memory rate limits: ${error.code || error.message}`);
      }
    });
    client.on('ready', () => {
      warned = false;
      console.log('Redis connected: rate limits are shared across instances');
    });
  }

  return client.status === 'ready' ? client : null;
}

export function redisMode() {
  return process.env.REDIS_URL ? 'redis (memory fallback)' : 'memory';
}

export async function closeRedis() {
  if (client) {
    await client.quit().catch(() => {});
    client = null;
  }
}
