import { UserRole } from '../types';

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: [
    'upload_packet', 'download_packet', 'list_packets', 'view_packet_detail',
    'tag_packet', 'delete_packet', 'create_tag', 'delete_tag',
    'manage_users', 'view_stats'
  ],
  power_user: [
    'upload_packet', 'download_packet', 'list_packets', 'view_packet_detail',
    'tag_packet', 'delete_packet', 'create_tag'
  ],
  user: [
    'upload_packet', 'download_packet', 'list_packets', 'view_packet_detail', 'tag_packet'
  ],
  readonly: [
    'download_packet', 'list_packets', 'view_packet_detail'
  ],
};

export function hasPermission(role: UserRole, action: string): boolean {
  return ROLE_PERMISSIONS[role]?.includes(action) ?? false;
}
