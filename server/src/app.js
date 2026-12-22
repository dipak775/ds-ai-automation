import 'express-async-errors';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import express from 'express';
import aiRoutes from './routes/aiRoutes.js';
import authRoutes from './routes/authRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import leadRoutes from './routes/leadRoutes.js';
import learningAdminRoutes from './routes/learningAdminRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import portalAdminRoutes from './routes/portalAdminRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import resultAdminRoutes from './routes/resultAdminRoutes.js';
import studentPortalRoutes from './routes/studentPortalRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import testimonialRoutes from './routes/testimonialRoutes.js';
import { verifyCertificate } from './controllers/studentController.js';
import { errorHandler } from './middleware/errorHandler.js';
import { rateLimit } from './middleware/rateLimiter.js';
import { sanitizeInput } from './middleware/sanitizeInput.js';
import { corsOptions, securityHeaders } from './middleware/security.js';

dotenv.config();

const app = express();
const isProduction = process.env.NODE_ENV === 'production';

validateEnvironment();

app.disable('x-powered-by');
configureTrustProxy();
// "simple" parser: ?a[$ne]=x stays a harmless text key instead of becoming a MongoDB operator object.
app.set('query parser', 'simple');

app.use(
  helmet({
    // This API only returns JSON, so the strictest possible CSP is safe.
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] }
    },
    frameguard: { action: 'deny' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    hsts: isProduction ? { maxAge: 15552000, includeSubDomains: true } : false
  })
);
app.use(securityHeaders);
app.use(cors(corsOptions()));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'DS Computer Institute AI Automation System' });
});

// Public forms only ever need a few hundred bytes, so cap them hard before anything is parsed.
app.use('/api/v1/public', express.json({ limit: '30kb' }));
app.use(express.json({ limit: '3mb' }));
app.use(sanitizeInput);

app.use(
  '/api',
  rateLimit({ name: 'global', windowMs: 15 * 60 * 1000, max: 2000, message: 'Too many requests. Please slow down.' })
);

const authRateLimit = rateLimit({
  name: 'auth',
  windowMs: 15 * 60 * 1000,
  max: 30,
  perPath: true,
  message: 'Too many login attempts. Please wait and try again.'
});
const verifyRateLimit = rateLimit({
  name: 'verify',
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many verification requests. Please wait and try again.'
});

app.use('/api/auth', authRateLimit, authRoutes);
app.use('/api/v1/public', publicRoutes);
app.use('/api/v1/student/auth/login', authRateLimit);
app.use('/api/v1/student', studentPortalRoutes);
app.get('/api/certificates/verify/:certificateId', verifyRateLimit, verifyCertificate);
app.use('/api/courses', courseRoutes);
app.use('/api/v1/admin/testimonials', testimonialRoutes);
app.use('/api/v1/admin/learning', learningAdminRoutes);
app.use('/api/v1/admin/results', resultAdminRoutes);
app.use('/api/v1/admin', portalAdminRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

app.use(errorHandler);

function configureTrustProxy() {
  const configured = process.env.TRUST_PROXY;
  if (configured !== undefined && configured !== '') {
    app.set('trust proxy', /^\d+$/.test(configured) ? Number(configured) : configured === 'true');
  } else if (isProduction) {
    app.set('trust proxy', 1);
  }
}

function validateEnvironment() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
  if (isProduction && process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
  if (isProduction && /replace-with|change-me|example|secret-key|password/i.test(process.env.JWT_SECRET)) {
    throw new Error('JWT_SECRET looks like a placeholder. Generate a random value.');
  }
  if (isProduction && !process.env.REDIS_URL) {
    console.warn('REDIS_URL is not set: rate limits are per-instance and reset on restart. Add Redis for production.');
  }
  if (isProduction && !process.env.MONGO_URI) throw new Error('MONGO_URI is required in production');
  if (isProduction && !process.env.CORS_ALLOWED_ORIGINS) {
    throw new Error('CORS_ALLOWED_ORIGINS is required in production');
  }
}

export default app;
