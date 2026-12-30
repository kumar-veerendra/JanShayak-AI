import axios from 'axios';

const rawApiBase = (import.meta.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const baseURL = rawApiBase
  ? (rawApiBase.endsWith('/api/v1') ? rawApiBase : `${rawApiBase}/api/v1`)
  : '/api/v1';

const api = axios.create({
  baseURL,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Synchronously attach stored JWT token on every outgoing request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('janshayak_token');
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for consistent error handling
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.message || error.message || 'An unexpected error occurred';
    return Promise.reject(new Error(message));
  }
);

export default api;
