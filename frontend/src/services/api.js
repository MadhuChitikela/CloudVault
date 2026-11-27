import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '';

const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT access token to every outgoing request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('cv_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Intercept 401s for automatic session expiry redirect
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // If unauthorized and not hitting auth endpoints or public share
      const isAuthUrl = error.config.url.includes('/auth/login') || error.config.url.includes('/share/public');
      if (!isAuthUrl) {
        localStorage.removeItem('cv_token');
        localStorage.removeItem('cv_user');
        if (window.location.pathname !== '/login' && !window.location.pathname.startsWith('/share/')) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (username, password) => api.post('/auth/login', { username, password }),
  register: (data) => api.post('/auth/register', data),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
};

export const filesApi = {
  listFiles: (params) => api.get('/files', { params }),
  uploadFiles: (formData, folderId, onUploadProgress) => {
    const url = folderId ? `/files/upload?folder_id=${folderId}` : '/files/upload';
    return api.post(url, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
  },
  getFile: (id) => api.get(`/files/${id}`),
  getDownloadUrl: (id) => api.get(`/files/${id}/download`),
  getPreview: (id) => api.get(`/files/${id}/preview`),
  renameFile: (id, newName) => api.patch(`/files/${id}/rename`, { new_name: newName }),
  moveFile: (id, folderId) => api.patch(`/files/${id}/move`, { folder_id: folderId }),
  toggleStar: (id, isStarred) => api.patch(`/files/${id}/star`, { is_starred: isStarred }),
  deleteFile: (id) => api.delete(`/files/${id}`),
};

export const foldersApi = {
  listFolders: (parentId) => api.get('/folders', { params: { parent_id: parentId } }),
  getFolderTree: () => api.get('/folders/tree'),
  getFolderDetails: (id) => api.get(`/folders/${id}`),
  createFolder: (name, parentId) => api.post('/folders', { name, parent_id: parentId }),
  renameFolder: (id, name) => api.patch(`/folders/${id}/rename`, { name }),
  moveFolder: (id, parentId) => api.patch(`/folders/${id}/move`, { parent_id: parentId }),
  deleteFolder: (id) => api.delete(`/folders/${id}`),
};

export const sharesApi = {
  createShareLink: (data) => api.post('/share/links', data),
  listMyLinks: () => api.get('/share/links'),
  revokeLink: (id) => api.delete(`/share/links/${id}`),
  shareWithUser: (data) => api.post('/share/permissions', data),
  listSharedWithMe: () => api.get('/share/shared-with-me'),
  removePermission: (id) => api.delete(`/share/permissions/${id}`),
  getPublicShareInfo: (token) => api.get(`/share/public/${token}`),
  verifyPublicPassword: (token, password) => api.post(`/share/public/${token}/verify-password`, { password }),
};

export const recycleBinApi = {
  list: () => api.get('/recycle-bin'),
  restoreFile: (id) => api.post(`/recycle-bin/files/${id}/restore`),
  restoreFolder: (id) => api.post(`/recycle-bin/folders/${id}/restore`),
  permanentDeleteFile: (id) => api.delete(`/recycle-bin/files/${id}/permanent`),
  permanentDeleteFolder: (id) => api.delete(`/recycle-bin/folders/${id}/permanent`),
  empty: () => api.delete('/recycle-bin/empty'),
};

export const dashboardApi = {
  getSummary: () => api.get('/dashboard'),
  getAnalytics: () => api.get('/dashboard/analytics'),
};

export const userApi = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.put('/users/profile', data),
  changePassword: (data) => api.put('/users/change-password', data),
  searchUsers: (query) => api.get('/users/search', { params: { q: query } }),
  adminListUsers: () => api.get('/users/admin/all'),
  adminUpdateQuota: (userId, data) => api.put(`/users/admin/${userId}/quota`, data),
};

export const healthApi = {
  check: () => api.get('/health'),
};

export default api;
