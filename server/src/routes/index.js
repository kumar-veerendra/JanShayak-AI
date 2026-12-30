const express = require('express');
const router = express.Router();
const reportRoutes = require('../modules/reports/report.routes');
const authRoutes = require('../modules/auth/auth.routes');
const departmentRoutes = require('../modules/departments/department.routes');

// Base Health Check endpoint
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'JanShayak AI API is healthy and operational',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Mount auth module routes
router.use('/auth', authRoutes);

// Mount departments email directory routes
router.use('/departments', departmentRoutes);

// Mount reports module routes
router.use('/reports', reportRoutes);

module.exports = router;
