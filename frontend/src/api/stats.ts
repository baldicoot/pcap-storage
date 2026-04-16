import { api } from './client';
import { Stats } from '../types';

export const statsApi = {
  get: async () => {
    const response = await api.get<Stats>('/stats');
    return response.data;
  },
};
