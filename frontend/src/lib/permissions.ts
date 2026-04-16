import { UserRole } from '../types';

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: [
    'upload_packet', 'download_packet', 'list_packets', 'view_packet_detail',
    'tag_packet', 'delete_packet', 'create_tag', 'delete_tag',
    'manage_users', 'view_stats', 'view_tags'
  ],
  power_user: [
    'upload_packet', 'download_packet', 'list_packets', 'view_packet_detail',
    'tag_packet', 'delete_packet', 'create_tag', 'view_stats', 'view_tags'
  ],
  user: [
    'upload_packet', 'download_packet', 'list_packets', 'view_packet_detail',
    'tag_packet', 'delete_packet', 'create_tag', 'delete_tag', 'view_stats', 'view_tags'
  ],
  readonly: [
    'download_packet', 'list_packets', 'view_packet_detail', 'view_stats', 'view_tags'
  ],
};

export function hasPermission(role: UserRole, action: string): boolean {
  return ROLE_PERMISSIONS[role]?.includes(action) ?? false;
}
