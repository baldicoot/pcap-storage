import { api } from './client';
import { Packet, PaginatedResponse, UserRole } from '../types';

export const packetsApi = {
  list: async (params: { page?: number; page_size?: number; search?: string; tags?: string }) => {
    const response = await api.get<PaginatedResponse<Packet>>('/packets', { params });
    return response.data;
  },
  getById: async (id: string) => {
    const response = await api.get<Packet>(`/packets/${id}`);
    return response.data;
  },
  upload: async (formData: FormData, hiddenFromRoles: UserRole[] = [], tags: string[] = []) => {
    const params = new URLSearchParams();
    hiddenFromRoles.forEach((r) => params.append('hidden_from_roles', r));
    tags.forEach((t) => params.append('tags', t));
    const response = await api.post<Packet>('/packets/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params,
    });
    return response.data;
  },
  update: async (id: string, data: { description?: string }) => {
    const response = await api.patch(`/packets/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/packets/${id}`);
    return response.data;
  },
  addTag: async (packetId: string, tagId: string) => {
    const response = await api.post(`/packets/${packetId}/tags?tag_id=${tagId}`);
    return response.data;
  },
  removeTag: async (packetId: string, tagId: string) => {
    const response = await api.delete(`/packets/${packetId}/tags/${tagId}`);
    return response.data;
  },
  download: async (packetId: string, filename: string) => {
    const response = await api.get(`/packets/${packetId}/download`, {
      responseType: 'blob',
    });
    const blob = new Blob([response.data]);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },
};
