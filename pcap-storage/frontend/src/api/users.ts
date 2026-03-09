import { api } from './client';
import { User, PaginatedResponse } from '../types';

export const usersApi = {
  list: async (params?: { page?: number; page_size?: number; include_inactive?: boolean }) => {
    const response = await api.get<PaginatedResponse<User>>('/users', { params });
    return response.data;
  },
  create: async (data: { username: string; password: string; role: string }) => {
    const response = await api.post<User>('/users', data);
    return response.data;
  },
  updateRole: async (id: string, role: string) => {
    const response = await api.put<User>(`/users/${id}/role`, { role });
    return response.data;
  },
  disable: async (id: string) => {
    const response = await api.post(`/users/${id}/disable`);
    return response.data;
  },
  enable: async (id: string) => {
    const response = await api.post(`/users/${id}/enable`);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/users/${id}`);
    return response.data;
  },
};
