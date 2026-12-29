const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/janshayak_ai',
  jwtSecret: process.env.JWT_SECRET || 'janshayak_civic_super_secret_jwt_key_2026',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@janshayak.gov.in',
    password: process.env.ADMIN_PASSWORD || 'Admin@123'
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || process.env.CLOUD_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || process.env.CLOUD_API_SECRET || ''
  }
};

module.exports = config;
