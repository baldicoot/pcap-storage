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

export function canDeletePacket(
  uploadedById: string | null,
  uploadedByRole: string | null,
  viewerId: string,
  viewerRole: UserRole
): boolean {
  // 自己上传的始终可以删除
  if (uploadedById === viewerId) return true;

  // 如果没有上传者角色信息，默认当作最低权限
  const uploaderRole = (uploadedByRole || 'readonly') as UserRole;

  // 非自己上传时，检查角色层级：只能删除比自己权限低的用户上传的数据包
  return ROLE_HIERARCHY[viewerRole] > ROLE_HIERARCHY[uploaderRole];
}

export function canDeleteTag(
  createdById: string | null,
  createdByRole: string | null,
  viewerId: string,
  viewerRole: UserRole
): boolean {
  return canDeletePacket(createdById, createdByRole, viewerId, viewerRole);
}
