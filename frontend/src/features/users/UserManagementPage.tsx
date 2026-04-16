import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '@/api/users';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { User } from '@/types';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import {
  UserPlus, Trash2, Shield, ShieldOff, Search,
  ChevronLeft, ChevronRight, AlertTriangle
} from 'lucide-react';

const ROLES = [
  { value: 'admin', label: '管理员', color: 'text-red-500' },
  { value: 'power_user', label: '高级用户', color: 'text-orange-500' },
  { value: 'user', label: '普通用户', color: 'text-blue-500' },
  { value: 'readonly', label: '只读用户', color: 'text-slate-500' },
];

export function UserManagementPage() {
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'user' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showInactive, setShowInactive] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [userToDelete, setUserToDelete] = useState<{ id: string; username: string } | null>(null);
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();

  const { data: usersData, isLoading } = useQuery({
    queryKey: ['users', page, showInactive],
    queryFn: () => usersApi.list({ page, page_size: 10, include_inactive: showInactive }),
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof newUser) => usersApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setNewUser({ username: '', password: '', role: 'user' });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => usersApi.updateRole(id, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const disableMutation = useMutation({
    mutationFn: (id: string) => usersApi.disable(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const enableMutation = useMutation({
    mutationFn: (id: string) => usersApi.enable(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const filteredUsers = (Array.isArray(usersData) ? usersData : usersData?.items || [])?.filter((u: User) =>
    u.username.toLowerCase().includes(search.toLowerCase())
  ) || [];

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  const getRoleInfo = (role: string) => {
    return ROLES.find(r => r.value === role) || ROLES[2];
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">用户管理</h1>
          <p className="text-sm text-slate-500 mt-1">管理系统用户账户和权限</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowInactive(!showInactive)}
            className={showInactive ? 'bg-amber-50 border-amber-200 text-amber-600' : ''}
          >
            {showInactive ? '隐藏禁用用户' : '显示禁用用户'}
          </Button>
        </div>
      </div>

      {/* Create User Form */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-4">创建新用户</h2>
        <div className="flex flex-wrap gap-4 items-end">
          <div className="space-y-2 flex-1 min-w-[150px]">
            <Label htmlFor="new-username" className="text-xs text-slate-500">用户名</Label>
            <Input
              id="new-username"
              placeholder="输入用户名"
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              className="h-10"
            />
          </div>
          <div className="space-y-2 flex-1 min-w-[150px]">
            <Label htmlFor="new-password" className="text-xs text-slate-500">密码</Label>
            <Input
              id="new-password"
              type="password"
              placeholder="输入密码"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className="h-10"
            />
          </div>
          <div className="space-y-2 flex-1 min-w-[150px]">
            <Label htmlFor="new-role" className="text-xs text-slate-500">角色</Label>
            <select
              id="new-role"
              className="h-10 w-full px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
            >
              {ROLES.map((role) => (
                <option key={role.value} value={role.value}>{role.label}</option>
              ))}
            </select>
          </div>
          <Button
            onClick={() => createMutation.mutate(newUser)}
            disabled={!newUser.username || !newUser.password || createMutation.isPending}
            className="h-10 px-4"
          >
            <UserPlus className="w-4 h-4 mr-2" />
            {createMutation.isPending ? '创建中...' : '创建用户'}
          </Button>
        </div>
      </div>

      {/* Search and User List */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900 dark:text-white">用户列表</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="搜索用户..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 w-64 h-9"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">用户</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">角色</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">状态</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">创建时间</th>
                <th className="text-right px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-400">加载中...</td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-400">暂无用户数据</td>
                </tr>
              ) : (
                filteredUsers.map((user: User) => (
                  <tr key={user.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white text-sm font-medium">
                          {user.username.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-medium text-slate-900 dark:text-white">{user.username}</div>
                          <div className="text-xs text-slate-400">ID: {user.id.slice(0, 8)}...</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <select
                        className={cn(
                          "text-sm font-medium bg-transparent border-0 cursor-pointer",
                          getRoleInfo(user.role).color
                        )}
                        value={user.role}
                        onChange={(e) => updateRoleMutation.mutate({ id: user.id, role: e.target.value })}
                        disabled={user.id === currentUser?.id}
                      >
                        {ROLES.map((role) => (
                          <option key={role.value} value={role.value}>{role.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-4">
                      <span className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
                        user.is_active
                          ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                          : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                      )}>
                        <span className={cn(
                          "w-1.5 h-1.5 rounded-full",
                          user.is_active ? "bg-green-500" : "bg-red-500"
                        )} />
                        {user.is_active ? '启用' : '禁用'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-500">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {user.is_active ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => disableMutation.mutate(user.id)}
                            disabled={user.id === currentUser?.id || disableMutation.isPending}
                            className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                          >
                            <ShieldOff className="w-4 h-4 mr-1" />
                            禁用
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => enableMutation.mutate(user.id)}
                            disabled={enableMutation.isPending}
                            className="text-green-600 hover:text-green-700 hover:bg-green-50"
                          >
                            <Shield className="w-4 h-4 mr-1" />
                            启用
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setUserToDelete({ id: user.id, username: user.username });
                            setShowDeleteDialog(true);
                          }}
                          disabled={user.id === currentUser?.id || deleteMutation.isPending}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {usersData && Array.isArray(usersData) && usersData.length > 10 && (
          <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div className="text-sm text-slate-500">
              共 {usersData.length} 个用户
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm px-2">第 {page} 页</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => p + 1)}
                disabled={page * 10 >= usersData.length}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500" />
              确认删除用户
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 py-4">
            <p className="text-slate-600 dark:text-slate-300">
              确定要删除用户 <span className="font-semibold">"{userToDelete?.username}"</span> 吗？
            </p>
            <p className="text-sm text-red-500 mt-2">
              此操作不可恢复，用户的所有数据将被永久删除。
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteDialog(false);
                setUserToDelete(null);
              }}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (userToDelete) {
                  deleteMutation.mutate(userToDelete.id);
                }
                setShowDeleteDialog(false);
                setUserToDelete(null);
              }}
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleteMutation.isPending ? '删除中...' : '确认删除'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
