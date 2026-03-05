import { api } from './client';
import { Tag } from '../types';

export const tagsApi = {
  list: async () => {
    const response = await api.get<Tag[]>('/tags');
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
