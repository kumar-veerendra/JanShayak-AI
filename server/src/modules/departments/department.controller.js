const departmentService = require('./department.service');
const { identifyDepartment } = require('../../services/departmentRouter.service');
const asyncHandler = require('../../utils/asyncHandler');

const listDepartments = asyncHandler(async (req, res) => {
  const includeInactive = req.query.all === 'true';
  const departments = await departmentService.getAllDepartments({ includeInactive });

  res.status(200).json({
    success: true,
    data: departments
  });
});

const lookupDepartment = asyncHandler(async (req, res) => {
  const source = req.method === 'POST' ? (req.body || {}) : (req.query || {});
  const {
    category = 'other',
    description = '',
    postcode = '',
    address = '',
    city = '',
    severity = 'Medium',
    roadTier = '',
    roadName = ''
  } = source;

  let resolved = await departmentService.findBestDepartmentInDB({
    category,
    description,
    postcode,
    formattedAddress: address,
    city,
    severityLevel: severity,
    roadTier,
    roadName
  });

  if (!resolved) {
    resolved = identifyDepartment({
      category,
      description,
      addressInfo: { formattedAddress: address, city, postcode }
    });
  }

  res.status(200).json({
    success: true,
    data: resolved
  });
});

const createDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.createDepartment(req.body || {});
  res.status(201).json({
    success: true,
    message: 'Department created successfully',
    data: department
  });
});

const updateDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.updateDepartment(req.params.code, req.body || {});
  res.status(200).json({
    success: true,
    message: 'Department updated successfully',
    data: department
  });
});

const deleteDepartment = asyncHandler(async (req, res) => {
  await departmentService.deleteDepartment(req.params.code);
  res.status(200).json({
    success: true,
    message: 'Department removed successfully'
  });
});

module.exports = {
  listDepartments,
  lookupDepartment,
  createDepartment,
  updateDepartment,
  deleteDepartment
};
