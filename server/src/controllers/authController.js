import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { clearFailures, clientIp, failureCount, recordFailure } from '../middleware/rateLimiter.js';

const TOKEN_TTL = process.env.ADMIN_TOKEN_TTL || '12h';
const IP_FAILURE_LIMIT = 5;
const IP_FAILURE_WINDOW_MS = 15 * 60 * 1000;
const ACCOUNT_FAILURE_LIMIT = 50;
const ACCOUNT_FAILURE_WINDOW_MS = 60 * 60 * 1000;

// Compared against when the email does not exist, so "unknown email" takes as long as
// "wrong password" and response time cannot be used to discover admin emails.
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-password', 10);

function signToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role, tv: user.tokenVersion || 0 }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL
  });
}

export async function login(req, res) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }
  if (email.length > 254 || password.length > 200) {
    return res.status(400).json({ message: 'Invalid email or password' });
  }

  // Failures are tracked per (IP + email) and per email. A lock for one IP never blocks the real
  // owner logging in from elsewhere, but a distributed guessing attack still gets slowed down.
  const ipKey = `admin:${clientIp(req)}:${email}`;
  const accountKey = `admin:${email}`;
  if ((await failureCount(ipKey)) >= IP_FAILURE_LIMIT || (await failureCount(accountKey)) >= ACCOUNT_FAILURE_LIMIT) {
    res.setHeader('Retry-After', String(Math.ceil(IP_FAILURE_WINDOW_MS / 1000)));
    return res.status(429).json({ message: 'Too many failed attempts. Please wait and try again.' });
  }

  const user = await User.findOne({ email });
  const matched = await bcrypt.compare(password, user?.password || DUMMY_HASH);

  if (!user || !matched || user.active === false) {
    await Promise.all([recordFailure(ipKey, IP_FAILURE_WINDOW_MS), recordFailure(accountKey, ACCOUNT_FAILURE_WINDOW_MS)]);
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  await clearFailures(ipKey);

  res.json({
    token: signToken(user),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
}

// Revokes every token issued to this admin (all devices) by bumping the token version.
export async function logout(req, res) {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.json({ message: 'Logged out' });
}

// Lets the owner confirm that the API sees the real visitor IP behind Render's proxy
// (rate limits are per IP). If "ip" shows a private 10.x address instead of your own public IP,
// set TRUST_PROXY to the right number of proxy hops.
export async function whoami(req, res) {
  res.json({
    user: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role },
    ip: clientIp(req),
    trustProxy: req.app.get('trust proxy') ?? false
  });
}
