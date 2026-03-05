import { api } from './client';
import { User } from '../types';

export const usersApi = {
  list: async () => {
    const response = await api.get<User[]>('/users');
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
  delete: async (id: string) => {
    const response = await api.delete(`/users/${id}`);
    return response.data;
  },
};
