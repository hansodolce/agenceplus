import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/authStore';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (error: unknown) => void }> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token!);
  });
  failedQueue = [];
};

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const { token, selectedAgencyId } = useAuthStore.getState();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (selectedAgencyId) {
    config.params = { ...config.params, agencyId: selectedAgencyId };
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const isAuthRoute = originalRequest?.url?.startsWith('/auth/');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute) {
      const refreshToken = useAuthStore.getState().refreshToken;
      if (!refreshToken) {
        useAuthStore.getState().logout();
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        }).catch(() => Promise.reject(error));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const response = await axios.post('/api/auth/refresh', { refreshToken });
        const { token, refreshToken: newRefreshToken } = response.data.data;
        useAuthStore.getState().setAuth({
          token,
          refreshToken: newRefreshToken,
          user: useAuthStore.getState().user!,
        });
        processQueue(null, token);
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      } catch (err) {
        processQueue(err, null);
        useAuthStore.getState().logout();
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;

export const authApi = {
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  register: (data: { email: string; password: string; firstName: string; lastName: string; agencyName: string }) =>
    api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
  refresh: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put('/auth/change-password', data),
  logout: () => api.post('/auth/logout'),
};

export const agenciesApi = {
  list: (params?: Record<string, string>) => api.get('/agencies', { params }),
  getById: (id: string) => api.get(`/agencies/${id}`),
  create: (data: Record<string, unknown>) => api.post('/agencies', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/agencies/${id}`, data),
  toggleActive: (id: string) => api.patch(`/agencies/${id}/toggle-active`),
  getGlobalStats: () => api.get('/agencies/stats/global'),
};

export const buildingsApi = {
  list: (params?: Record<string, string>) => api.get('/buildings', { params }),
  getById: (id: string) => api.get(`/buildings/${id}`),
  create: (data: Record<string, unknown>) => api.post('/buildings', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/buildings/${id}`, data),
  delete: (id: string) => api.delete(`/buildings/${id}`),
  getStats: (id: string) => api.get(`/buildings/${id}/stats`),
  createFloor: (buildingId: string, data: Record<string, unknown>) =>
    api.post(`/buildings/${buildingId}/floors`, data),
  updateFloor: (id: string, data: Record<string, unknown>) =>
    api.put(`/buildings/floors/${id}`, data),
  deleteFloor: (id: string) => api.delete(`/buildings/floors/${id}`),
  createUnit: (buildingId: string, data: Record<string, unknown>) =>
    api.post(`/buildings/${buildingId}/units`, data),
  updateUnit: (id: string, data: Record<string, unknown>) =>
    api.put(`/buildings/units/${id}`, data),
  deleteUnit: (id: string) => api.delete(`/buildings/units/${id}`),
  getUnits: (params?: Record<string, string>) => api.get('/buildings/units', { params }),
};

export const propertiesApi = {
  list: (params?: Record<string, string>) => api.get('/properties', { params }),
  getById: (id: string) => api.get(`/properties/${id}`),
  create: (data: Record<string, unknown>) => api.post('/properties', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/properties/${id}`, data),
  delete: (id: string) => api.delete(`/properties/${id}`),
  getStats: (id: string) => api.get(`/properties/${id}/stats`),
};

export const ownersApi = {
  list: (params?: Record<string, string>) => api.get('/owners', { params }),
  getById: (id: string) => api.get(`/owners/${id}`),
  create: (data: Record<string, unknown>) => api.post('/owners', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/owners/${id}`, data),
  delete: (id: string) => api.delete(`/owners/${id}`),
  getStats: (id: string, params?: Record<string, string>) => api.get(`/owners/${id}/stats`, { params }),
};

export const tenantsApi = {
  list: (params?: Record<string, string>) => api.get('/tenants', { params }),
  getById: (id: string) => api.get(`/tenants/${id}`),
  create: (data: Record<string, unknown>) => api.post('/tenants', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/tenants/${id}`, data),
  delete: (id: string) => api.delete(`/tenants/${id}`),
  getStats: (id: string) => api.get(`/tenants/${id}/stats`),
  getPayments: (id: string) => api.get(`/tenants/${id}/payments`),
};

export const contractsApi = {
  list: (params?: Record<string, string>) => api.get('/contracts', { params }),
  getById: (id: string) => api.get(`/contracts/${id}`),
  create: (data: Record<string, unknown>) => api.post('/contracts', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/contracts/${id}`, data),
  terminate: (id: string) => api.post(`/contracts/${id}/terminate`),
  renew: (id: string) => api.post(`/contracts/${id}/renew`),
  archive: (id: string) => api.post(`/contracts/${id}/archive`),
  getStats: () => api.get('/contracts/stats/overview'),
};

export const paymentsApi = {
  list: (params?: Record<string, string>) => api.get('/payments', { params }),
  getById: (id: string) => api.get(`/payments/${id}`),
  create: (data: Record<string, unknown>) => api.post('/payments', data),
  delete: (id: string) => api.delete(`/payments/${id}`),
  getStats: () => api.get('/payments/stats/overview'),
  export: (params?: Record<string, string>) => api.get('/payments/export', { params }),
};

export const rentsApi = {
  list: (params?: Record<string, string>) => api.get('/rents', { params }),
  getById: (id: string) => api.get(`/rents/${id}`),
};

export const commissionsApi = {
  list: (params?: Record<string, string>) => api.get('/commissions', { params }),
  getById: (id: string) => api.get(`/commissions/${id}`),
  getStats: () => api.get('/commissions/stats/overview'),
};

export const searchApi = {
  global: (query: string) => api.get(`/search?q=${encodeURIComponent(query)}`),
};

export const depositsApi = {
  list: (params?: Record<string, string>) => api.get('/deposits', { params }),
  refund: (id: string, data: Record<string, unknown>) => api.post(`/deposits/${id}/refund`, data),
};

export const settlementsApi = {
  list: (params?: Record<string, string>) => api.get('/settlements', { params }),
  getById: (id: string) => api.get(`/settlements/${id}`),
  create: (data: Record<string, unknown>) => api.post('/settlements', data),
  preview: (params: Record<string, string>) => api.get('/settlements/preview', { params }),
  updateStatus: (id: string, status: string) =>
    api.patch(`/settlements/${id}/status`, { status }),
  getStats: () => api.get('/settlements/stats/overview'),
  getPendingOwners: () => api.get('/settlements/pending-owners'),
  getReport: (id: string) => api.get(`/settlements/${id}/report`),
  getAvailableMonths: (ownerId: string) => api.get('/settlements/available-months', { params: { ownerId } }),
};

export const maintenanceApi = {
  list: (params?: Record<string, string>) => api.get('/maintenance', { params }),
  getById: (id: string) => api.get(`/maintenance/${id}`),
  create: (data: Record<string, unknown>) => api.post('/maintenance', data),
  updateStatus: (id: string, status: string) =>
    api.patch(`/maintenance/${id}/status`, { status }),
  assign: (id: string, providerId: string) =>
    api.patch(`/maintenance/${id}/assign`, { providerId }),
  getStats: () => api.get('/maintenance/stats/overview'),
};

export const providersApi = {
  list: (params?: Record<string, string>) => api.get('/providers', { params }),
  getById: (id: string) => api.get(`/providers/${id}`),
  create: (data: Record<string, unknown>) => api.post('/providers', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/providers/${id}`, data),
  delete: (id: string) => api.delete(`/providers/${id}`),
  getStats: (id: string) => api.get(`/providers/${id}/stats`),
};

export const inspectionsApi = {
  list: (params?: Record<string, string>) => api.get('/inspections', { params }),
  getById: (id: string) => api.get(`/inspections/${id}`),
  create: (data: Record<string, unknown>) => api.post('/inspections', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/inspections/${id}`, data),
  delete: (id: string) => api.delete(`/inspections/${id}`),
};

export const documentsApi = {
  list: (params?: Record<string, string>) => api.get('/documents', { params }),
  getById: (id: string) => api.get(`/documents/${id}`),
  create: (data: FormData) =>
    api.post('/documents', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  delete: (id: string) => api.delete(`/documents/${id}`),
};

export const dashboardApi = {
  getKPIs: (params?: Record<string, string>) => api.get('/dashboard/kpis', { params }),
  getRevenueChart: (params?: Record<string, string>) =>
    api.get('/dashboard/revenue-chart', { params }),
  getOccupancyChart: (params?: Record<string, string>) =>
    api.get('/dashboard/occupancy-chart', { params }),
  getPaymentChart: (params?: Record<string, string>) =>
    api.get('/dashboard/payment-chart', { params }),
  getPropertyDistribution: () => api.get('/dashboard/property-distribution'),
  getRecentActivity: () => api.get('/dashboard/recent-activity'),
};

export const reportsApi = {
  getFinancial: (params?: Record<string, string>) =>
    api.get('/reports/financial', { params }),
  getOccupancy: (params?: Record<string, string>) =>
    api.get('/reports/occupancy', { params }),
  getCommissions: (params?: Record<string, string>) =>
    api.get('/reports/commissions', { params }),
  getOwner: (ownerId: string, params?: Record<string, string>) =>
    api.get(`/reports/owner/${ownerId}`, { params }),
  getBuilding: (buildingId: string, params?: Record<string, string>) =>
    api.get(`/reports/building/${buildingId}`, { params }),
};

export const activityApi = {
  list: (params?: Record<string, string>) => api.get('/activity', { params }),
  getById: (id: string) => api.get(`/activity/${id}`),
};

export const chargesApi = {
  list: (params?: Record<string, string>) => api.get('/charges', { params }),
  create: (data: Record<string, unknown>) => api.post('/charges', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/charges/${id}`, data),
  delete: (id: string) => api.delete(`/charges/${id}`),
  updateAll: (data: Record<string, unknown>[]) => api.put('/charges', { charges: data }),
};

export const profileApi = {
  update: (data: Record<string, unknown>) => api.put('/auth/profile', data),
};

export const notificationsApi = {
  list: (params?: Record<string, string>) => api.get('/notifications', { params }),
  markAsRead: (id: string) => api.patch(`/notifications/${id}/read`),
  markAllAsRead: () => api.patch('/notifications/read-all'),
};
