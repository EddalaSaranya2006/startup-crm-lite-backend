import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';

// Security packages
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';

// Load environment variables FIRST before anything else reads process.env
dotenv.config();

import connectDB from './config/database.js';
import errorHandler from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import leadRoutes from './routes/leadRoutes.js';

// ==========================================
// Environment Validation
// ==========================================
/**
 * Ensures all required environment variables are present before starting the server.
 * Prevents accidental deployments with missing configuration.
 */
const checkRequiredEnvVars = () => {
  const required = ['MONGODB_URI', 'JWT_SECRET', 'PORT'];
  const missing = required.filter(envVar => !process.env[envVar]);

  if (missing.length > 0) {
    console.error(`FATAL ERROR: Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
};

// Initialize the Express application
const app = express();

// ==========================================
// Middleware Configuration (ORDER MATTERS)
// ==========================================

// 1. Security Headers via Helmet
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: false,
  })
);

// 2. CORS Configuration
// Dynamically allows specific origins while explicitly allowing the Authorization header
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://startup-crm-lite.vercel.app',
  'https://startup-crm-lite-nine.vercel.app'
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    exposedHeaders: ['Authorization'],
    optionsSuccessStatus: 204,
  })
);



// 3. Rate Limiting
// General API rate limiter (100 requests per 15 mins)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { success: false, message: 'Too many requests, please try again later.' }
});

// Stricter rate limiter for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many auth attempts.' }
});

// 4. HTTP Request Logging
// Use verbose 'combined' format in production, and concise 'dev' format in development
if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined'));
} else {
  app.use(morgan('dev'));
}

// 5. Body Parsers & Sanitization
// Parse incoming JSON payloads (limit size to prevent DoS attacks)
app.use(express.json({ limit: '10kb' }));
// Parse URL-encoded form data
app.use(express.urlencoded({ extended: true }));
// Data Sanitization against NoSQL query injection
// Note: express-mongo-sanitize's default middleware attempts to reassign req.query, 
// which crashes in Express 5. We use the sanitize() method directly to modify objects in-place.
app.use((req, res, next) => {
  if (req.body) mongoSanitize.sanitize(req.body);
  if (req.query) mongoSanitize.sanitize(req.query);
  if (req.params) mongoSanitize.sanitize(req.params);
  next();
});


// ==========================================
// Routes
// ==========================================

// Apply general rate limit to all /api/ routes
app.use('/api/', generalLimiter);

// Health check — useful for deployment/uptime monitoring
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});

// Feature Routes
app.use('/api/auth', authLimiter, authRoutes); // Apply strict auth rate limit
app.use('/api/leads', leadRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} not found` });
});

// ==========================================
// Global Error Handler (must be last)
// ==========================================
app.use(errorHandler);

// ==========================================
// Server & Database Initialization
// ==========================================
const PORT = process.env.PORT || 5000;
const MODE = process.env.NODE_ENV || 'development';

// Validate environment variables before attempting connection
checkRequiredEnvVars();

let server;
connectDB().then(() => {
  server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} in ${MODE} mode`);
  });
});

// ==========================================
// Graceful Shutdown
// ==========================================
/**
 * Safely closes MongoDB connection and HTTP server before process exits.
 * Useful for containerized environments (Docker/Kubernetes).
 */
const shutdown = async () => {
  console.log('SIGTERM/SIGINT received. Shutting down gracefully...');
  
  if (server) {
    server.close(() => {
      console.log('HTTP server closed.');
    });
  }
  
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.close(false);
    console.log('MongoDB connection closed.');
  }
  
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
