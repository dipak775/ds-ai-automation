import 'express-async-errors';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { connectDB } from './config/db.js';
import aiRoutes from './routes/aiRoutes.js';
import authRoutes from './routes/authRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import leadRoutes from './routes/leadRoutes.js';
import learningAdminRoutes from './routes/learningAdminRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import portalAdminRoutes from './routes/portalAdminRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import resultAdminRoutes from './routes/resultAdminRoutes.js';
import studentPortalRoutes from './routes/studentPortalRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import testimonialRoutes from './routes/testimonialRoutes.js';
import { verifyCertificate } from './controllers/studentController.js';
import { errorHandler } from './middleware/errorHandler.js';
import { corsOptions, rateLimit, securityHeaders } from './middleware/security.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

validateEnvironment();

if (isProduction) app.set('trust proxy', 1);
app.use(securityHeaders);
app.use(cors(corsOptions()));
app.use(express.json({ limit: '3mb' }));

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many login attempts. Please wait and try again.'
});
const verifyRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Too many verification requests. Please wait and try again.'
});
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'DS Computer Institute AI Automation System' });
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
app.use('/api/students', studentRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

app.use(errorHandler);

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`Server running on port ${port}`);
    });
  })
  .catch((error) => {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  });

function validateEnvironment() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
  if (isProduction && process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
  if (isProduction && !process.env.MONGO_URI) throw new Error('MONGO_URI is required in production');
  if (isProduction && !process.env.CORS_ALLOWED_ORIGINS) {
    throw new Error('CORS_ALLOWED_ORIGINS is required in production');
  }
}
