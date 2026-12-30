import api from '../../../services/api';

/**
 * Fetches active municipal departments & their prioritized contacts from MongoDB.
 */
export const fetchDepartments = async (includeInactive = false) => {
  return api.get('/departments', {
    params: includeInactive ? { all: 'true' } : undefined
  });
};

/**
 * Looks up the best matching department email (Priority 1 + CC) using category, postcode & locality.
 */
export const lookupDepartmentEmail = async ({
  category,
  description = '',
  postcode = '',
  address = '',
  city = '',
  severity = 'Medium',
  roadTier = '',
  roadName = ''
}) => {
  return api.post('/departments/lookup', {
    category,
    description,
    postcode,
    address,
    city,
    severity,
    roadTier,
    roadName
  }, { timeout: 5000 });
};

export const createDepartment = async (payload) => {
  return api.post('/departments', payload);
};

export const updateDepartment = async (code, payload) => {
  return api.patch(`/departments/${encodeURIComponent(code)}`, payload);
};

export const deleteDepartment = async (code) => {
  return api.delete(`/departments/${encodeURIComponent(code)}`);
};
