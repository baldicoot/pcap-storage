export type UserRole = 'admin' | 'power_user' | 'user' | 'readonly';

export interface User {
  id: string;
  username: string;
  role: UserRole;
  created_at: string;
  is_active: boolean;
  api_key?: string;
  last_login?: string | null;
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
  uploaded_by: string | null;
  uploaded_by_username: string | null;
  uploaded_by_role: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  tags: string[];
  hidden_from_roles: UserRole[];
}

export interface PacketVisibility {
  packet_id: string;
  hidden_from_roles: UserRole[];
}

export interface PacketUploadRequest {
  description?: string;
  hidden_from_roles: UserRole[];
}

export interface Tag {
  id: string;
  name: string;
  created_by: string | null;
  created_by_username: string | null;
  created_by_role: string | null;
  created_at: string;
}

export interface ProtocolStat {
  protocol: string;
  count: number;
  percentage: number;
}

export interface OperationLog {
  id: string;
  username: string;
  action: string;
  resource_type: string;
  resource_name: string | null;
  details: string | null;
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
  protocol_stats: ProtocolStat[];
  operation_logs: OperationLog[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
