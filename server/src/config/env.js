const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function parseCloudinaryUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return {};
  const match = rawUrl.trim().match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/i);
  if (!match) return {};
  return { apiKey: match[1], apiSecret: match[2], cloudName: match[3] };
}

const parsedCloudinary = parseCloudinaryUrl(process.env.CLOUDINARY_URL);

const rawAiUrl = process.env.AI_SERVICE_URL;
const aiServiceUrl =
  rawAiUrl === undefined
    ? 'http://127.0.0.1:8000'
    : ['none', 'off', 'disabled', 'false', ''].includes(rawAiUrl.trim().toLowerCase())
      ? ''
      : rawAiUrl.trim().replace(/\/+$/, '');

const rawClientUrls = process.env.CLIENT_URL || 'http://localhost:5173';
const clientOrigins = rawClientUrls
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,
  clientUrl: clientOrigins[0] || 'http://localhost:5173',
  clientOrigins,
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/janshayak_ai',
  jwtSecret: process.env.JWT_SECRET || 'janshayak_civic_super_secret_jwt_key_2026',
  aiServiceUrl,
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@janshayak.gov.in',
    password: process.env.ADMIN_PASSWORD || 'Admin@123'
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUD_NAME || parsedCloudinary.cloudName || '',
    apiKey: process.env.CLOUDINARY_API_KEY || process.env.CLOUD_API_KEY || parsedCloudinary.apiKey || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || process.env.CLOUD_API_SECRET || parsedCloudinary.apiSecret || ''
  }
};

module.exports = config;
