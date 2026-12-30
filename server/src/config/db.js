const mongoose = require('mongoose');
const config = require('./env');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 10000
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error(`⚠️  MongoDB Connection Warning: ${error.message}`);
    console.log('ℹ️  Ensure MongoDB is running locally or provide a valid MONGODB_URI in server/.env');
    // In development mode, allow the server to continue running for health and mock testing
    if (config.env === 'production') {
      process.exit(1);
    }
  }
};

module.exports = connectDB;
