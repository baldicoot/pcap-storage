import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import { authApi } from '@/api/auth';
import {
  BarChart3, FileSearch, Tags, Upload, Users,
  LogOut, ChevronLeft, Menu, Settings, Clock, ChevronDown, X
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent
} from '@/components/ui/dialog';

const navigation = [
  { name: '数据统计', href: '/stats', icon: BarChart3, permission: 'view_stats' },
  { name: '数据列表', href: '/packets', icon: FileSearch, permission: 'list_packets' },
  { name: '标签列表', href: '/tags', icon: Tags, permission: 'view_tags' },
  { name: '数据上传', href: '/packets/upload', icon: Upload, permission: 'upload_packet' },
  { name: '用户管理', href: '/users', icon: Users, permission: 'manage_users' },
];

export function Sidebar() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [isChanging, setIsChanging] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const filteredNav = navigation.filter((item) => {
    if (!user) return false;
    return hasPermission(user.role, item.permission);
  });

  const formatLastLogin = (lastLogin: string | null | undefined) => {
    if (!lastLogin) return '首次登录';
    const date = new Date(lastLogin);
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleChangePassword = async () => {
    setPasswordError('');
    setPasswordSuccess('');

    if (!oldPassword) {
      setPasswordError('请输入旧密码');
      return;
    }
    if (!newPassword) {
      setPasswordError('请输入新密码');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('两次输入的密码不一致');
      return;
    }

    setIsChanging(true);
    try {
      await authApi.changePassword(oldPassword, newPassword);
      setPasswordSuccess('密码修改成功');
      setTimeout(() => {
        closePasswordDialog();
      }, 1500);
    } catch (error: any) {
      setPasswordError(error.response?.data?.detail || '修改失败');
    } finally {
      setIsChanging(false);
    }
  };

  const closePasswordDialog = () => {
    setShowPasswordDialog(false);
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
    setPasswordSuccess('');
  };

  return (
    <>
      <div
        className={cn(
          "flex flex-col h-screen bg-gradient-to-b from-slate-900 to-slate-800 text-white transition-all duration-300",
          collapsed ? "w-16" : "w-64"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700/50">
          {!collapsed && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center">
                <FileSearch className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="font-bold text-sm">PCAP Storage</h1>
                <p className="text-xs text-slate-400">数据包管理系统</p>
              </div>
            </div>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-lg hover:bg-slate-700/50 transition-colors"
          >
            {collapsed ? <Menu className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {filteredNav.map((item) => {
            const exactMatch = filteredNav.find((n) => location.pathname === n.href);
            const isActive = location.pathname === item.href ||
              (!exactMatch && item.href !== '/stats' && location.pathname.startsWith(item.href));

            return (
              <Link
                key={item.name}
                to={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200",
                  isActive
                    ? "bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border-l-2 border-cyan-400"
                    : "hover:bg-slate-700/50"
                )}
              >
                <item.icon
                  className={cn(
                    "w-5 h-5 flex-shrink-0",
                    isActive ? "text-cyan-400" : "text-slate-400"
                  )}
                />
                {!collapsed && (
                  <span
                    className={cn(
                      "text-sm font-medium",
                      isActive ? "text-white" : "text-slate-300"
                    )}
                  >
                    {item.name}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Section */}
        <div className="p-3 border-t border-slate-700/50">
          <div
            className={cn(
              "flex items-center gap-2",
              collapsed ? "justify-center" : ""
            )}
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-sm font-medium flex-shrink-0">
              {user?.username?.charAt(0).toUpperCase() || 'U'}
            </div>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{user?.username}</div>
                <div className="text-xs text-slate-400 capitalize">
                  {user?.role === 'admin' ? '管理员' :
                   user?.role === 'power_user' ? '高级用户' :
                   user?.role === 'user' ? '普通用户' : '只读用户'}
                </div>
              </div>
            )}

            {!collapsed && (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className={cn(
                    "p-1.5 rounded-lg transition-colors",
                    showUserMenu
                      ? "bg-cyan-500/20 text-cyan-400"
                      : "hover:bg-slate-700/50 text-slate-400 hover:text-white"
                  )}
                >
                  <ChevronDown className={cn("w-4 h-4 transition-transform", showUserMenu && "rotate-180")} />
                </button>

                {showUserMenu && (
                  <div className="absolute bottom-full right-0 mb-2 w-64 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50">
                    <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-sm font-medium text-white">
                          {user?.username?.charAt(0).toUpperCase() || 'U'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {user?.username}
                          </div>
                          <div className="text-xs text-slate-500">
                            {user?.role === 'admin' ? '管理员' :
                             user?.role === 'power_user' ? '高级用户' :
                             user?.role === 'user' ? '普通用户' : '只读用户'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-2.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                      <Clock className="w-3.5 h-3.5" />
                      <span>上次登录: {formatLastLogin(user?.last_login)}</span>
                    </div>

                    <div className="py-1">
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          setShowPasswordDialog(true);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Settings className="w-4 h-4 text-slate-400" />
                        <span>修改密码</span>
                      </button>
                      <button
                        onClick={logout}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>退出登录</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {collapsed && (
              <button
                onClick={logout}
                className="p-2 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors"
                title="退出登录"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Change Password Dialog */}
      <Dialog open={showPasswordDialog} onOpenChange={closePasswordDialog}>
        <DialogContent className="sm:max-w-[380px] !p-0 overflow-hidden">
          {/* Header */}
          <div className="relative px-6 py-4 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center shadow-lg shadow-cyan-500/20">
                <Settings className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">修改密码</h2>
                <p className="text-xs text-slate-500">定期更换密码有助于账户安全</p>
              </div>
            </div>
            <button
              onClick={closePasswordDialog}
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="w-4 h-4 text-slate-400" />
            </button>
          </div>

          {/* Content */}
          <div className="px-6 py-5 space-y-4">
            {passwordError && (
              <div className="mb-4 px-4 py-2.5 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                <p className="text-sm text-red-600 dark:text-red-400">{passwordError}</p>
              </div>
            )}
            {passwordSuccess && (
              <div className="mb-4 px-4 py-2.5 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                <p className="text-sm text-green-600 dark:text-green-400">{passwordSuccess}</p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="old-password" className="text-xs font-medium text-slate-600 dark:text-slate-400">旧密码</Label>
              <div className="relative">
                <Input
                  id="old-password"
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="请输入旧密码"
                  className="h-11 pr-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-password" className="text-xs font-medium text-slate-600 dark:text-slate-400">新密码</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="请输入新密码"
                  className="h-11 pr-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-password" className="text-xs font-medium text-slate-600 dark:text-slate-400">确认密码</Label>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="请再次输入新密码"
                  className="h-11 pr-10"
                />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-3">
            <Button
              variant="outline"
              onClick={closePasswordDialog}
              className="h-9 px-5"
            >
              取消
            </Button>
            <Button
              onClick={handleChangePassword}
              disabled={isChanging || !oldPassword || !newPassword || !confirmPassword}
              className="h-9 px-5 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 shadow-lg shadow-cyan-500/20"
            >
              {isChanging ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  修改中
                </span>
              ) : '确定'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
