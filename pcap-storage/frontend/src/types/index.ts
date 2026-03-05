export type UserRole = 'admin' | 'power_user' | 'user' | 'readonly';

export interface User {
  id: string;
  username: string;
  role: UserRole;
  created_at: string;
  is_active: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Packet {
  id: string;
  filename: string;
  filepath: string;
  file_size: number;
  checksum: string;
  description?: string;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface Tag {
  id: string;
  name: string;
  created_at: string;
}

export interface Stats {
  total_packets: number;
  total_size_bytes: number;
  total_users: number;
  total_tags: number;
  packets_by_user: Array<{
    user_id: string;
    username: string;
    count: number;
    total_size: number;
  }>;
  top_tags: Array<{
    tag_id: string;
    name: string;
    usage_count: number;
  }>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
