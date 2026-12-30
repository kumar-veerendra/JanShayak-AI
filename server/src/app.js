const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const config = require('./config/env');
const routes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { createRateLimiter } = require('./middleware/rateLimiter');

const app = express();

// Trust reverse proxy headers (Render, Railway, Nginx, Cloudflare) for accurate req.ip rate limiting
app.set('trust proxy', 1);

// Request logger in development
if (config.env === 'development') {
  app.use(morgan('dev'));
}

// Enable CORS across single or comma-separated client origins
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const cleanOrigin = origin.replace(/\/+$/, '');
    if (
      config.clientOrigins.includes('*') ||
      config.clientOrigins.includes(cleanOrigin)
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS origin denied: ${origin}`));
  },
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting on API routes (Gap 9)
app.use('/api/v1/auth', createRateLimiter({ windowMs: 60 * 1000, max: 120 }));
app.use('/api/v1/reports', createRateLimiter({ windowMs: 60 * 1000, max: 300 }));

// Mount API v1 routes
app.use('/api/v1', routes);

// 404 handler
app.use(notFound);

// Centralized error handler
app.use(errorHandler);

module.exports = app;
