import { api } from './client';
import { LoginRequest, TokenResponse } from '../types';

export const authApi = {
  login: async (data: LoginRequest): Promise<TokenResponse> => {
    const response = await api.post<TokenResponse>('/auth/login', data);
    return response.data;
  },
  register: async (data: { username: string; password: string; role: string }) => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },
};
