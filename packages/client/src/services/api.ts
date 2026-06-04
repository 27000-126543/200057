import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error);
    return Promise.reject(error);
  }
);

export const taskApi = {
  create: (data: any) => api.post('/tasks', data),
  list: (params?: any) => api.get('/tasks', { params }),
  get: (id: string) => api.get(`/tasks/${id}`),
  submit: (id: string) => api.put(`/tasks/${id}/submit`),
  pause: (id: string) => api.put(`/tasks/${id}/pause`),
  resume: (id: string) => api.put(`/tasks/${id}/resume`),
  rollback: (id: string) => api.put(`/tasks/${id}/rollback`),
  getStatus: (id: string) => api.get(`/tasks/${id}/status`),
  uploadMagneticField: (id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/tasks/${id}/upload/magnetic-field`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  uploadCoronaImage: (id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/tasks/${id}/upload/corona-image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  }
};

export const alertApi = {
  getActive: () => api.get('/alerts/active'),
  getHistory: (params?: any) => api.get('/alerts/history', { params }),
  getByTask: (taskId: string) => api.get(`/alerts/task/${taskId}`),
  get: (id: string) => api.get(`/alerts/${id}`),
  review: (id: string, data: any) => api.put(`/alerts/${id}/review`, data),
  approve: (id: string) => api.put(`/alerts/${id}/approve`),
  reject: (id: string, data: any) => api.put(`/alerts/${id}/reject`, data),
  generatePrediction: (data: any) => api.post('/alerts/generate-prediction', data)
};

export const reportApi = {
  generate: (taskId: string) => api.get(`/reports/${taskId}`, { responseType: 'blob' }),
  exportMagneticField: (params?: any) => api.get('/reports/export/magnetic-field', { params, responseType: 'blob' }),
  exportAlerts: (params?: any) => api.get('/reports/export/alerts', { params, responseType: 'blob' })
};

export const recommendationApi = {
  get: (activeRegionId?: string) => api.get('/recommendations', { params: { activeRegionId } }),
  getBands: () => api.get('/recommendations/bands')
};

export const dashboardApi = {
  getStats: () => api.get('/dashboard/stats'),
  getTrends: (days?: number) => api.get('/dashboard/trends', { params: { days } }),
  getTaskDistribution: () => api.get('/dashboard/task-distribution'),
  getAlertStatistics: () => api.get('/dashboard/alert-statistics'),
  getResearchGroups: () => api.get('/dashboard/research-groups'),
  getGroupStatuses: () => api.get('/dashboard/research-groups/statuses'),
  createGroup: (data: any) => api.post('/dashboard/research-groups', data),
  suspendGroup: (groupName: string, reason: string) => api.put(`/dashboard/research-groups/${groupName}/suspend`, { reason }),
  resumeGroup: (groupName: string) => api.put(`/dashboard/research-groups/${groupName}/resume`)
};

export default api;
