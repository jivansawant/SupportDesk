import axios from 'axios';

const baseURL = import.meta.env.DEV
  ? ''
  : import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authApi = {
  register: (payload) => api.post('/api/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/api/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/api/auth/logout'),
};

export const userApi = {
  me: () => api.get('/api/users/me').then((r) => r.data),
  list: (params) => api.get('/api/users', { params }).then((r) => r.data),
};

export const ticketApi = {
  stats: (params) => api.get('/api/tickets/stats', { params }).then((r) => r.data),
  mine: (params) => api.get('/api/tickets/mine', { params }).then((r) => r.data),
  support: (params) => api.get('/api/tickets/support', { params }).then((r) => r.data),
  all: (params) => api.get('/api/tickets', { params }).then((r) => r.data),
  byId: (id) => api.get(`/api/tickets/${id}`).then((r) => r.data),
  create: (payload) => api.post('/api/tickets', payload).then((r) => r.data),
  updateStatus: (id, status) =>
    api.patch(`/api/tickets/${id}/status`, { status }).then((r) => r.data),
  assign: (id, supportUserId) =>
    api.post(`/api/tickets/${id}/assign`, { supportUserId }).then((r) => r.data),
  addNote: (id, note) => api.post(`/api/tickets/${id}/notes`, { note }).then((r) => r.data),
};

export default api;
