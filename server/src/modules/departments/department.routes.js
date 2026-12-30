const express = require('express');
const router = express.Router();
const departmentController = require('./department.controller');
const { protect, requireRole } = require('../../middleware/authMiddleware');

// Public read & email-lookup endpoints (used by Citizen Report Form & Email Draft)
router.get('/', departmentController.listDepartments);
router.get('/lookup', departmentController.lookupDepartment);
router.post('/lookup', departmentController.lookupDepartment);

// Admin-only Department Email Directory CRUD
router.post('/', protect, requireRole('admin'), departmentController.createDepartment);
router.patch('/:code', protect, requireRole('admin'), departmentController.updateDepartment);
router.delete('/:code', protect, requireRole('admin'), departmentController.deleteDepartment);

module.exports = router;
