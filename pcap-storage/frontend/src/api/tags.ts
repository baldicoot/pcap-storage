import { api } from './client';
import { Tag } from '../types';

export const tagsApi = {
  list: async (params?: { search?: string; username?: string; skip?: number; limit?: number }) => {
    const response = await api.get<Tag[]>('/tags', { params });
    return response.data;
  },
  create: async (data: { name: string }) => {
    const response = await api.post<Tag>('/tags', data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/tags/${id}`);
    return response.data;
  },
};
