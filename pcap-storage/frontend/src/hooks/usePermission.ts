import { useAuth } from './useAuth';
import { hasPermission } from '../lib/permissions';
import { UserRole } from '../types';

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  admin: 4,
  power_user: 3,
  user: 2,
  readonly: 1,
};

export function usePermission(action: string): boolean {
  const { user } = useAuth();
  if (!user) return false;
  return hasPermission(user.role, action);
}

export function canViewPacket(
  uploadedById: string,
  uploadedByRole: UserRole,
  viewerId: string,
  viewerRole: UserRole,
  hiddenFromRoles: UserRole[] = []
): boolean {
  // 自己上传的始终可见
  if (uploadedById === viewerId) return true;

  // 显式配置覆盖默认规则
  if (hiddenFromRoles.length > 0) {
    return !hiddenFromRoles.includes(viewerRole);
  }

  // 层级默认规则
  return ROLE_HIERARCHY[viewerRole] >= ROLE_HIERARCHY[uploadedByRole];
}
