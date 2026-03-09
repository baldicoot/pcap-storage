import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import {
  BarChart3, FileSearch, Tags, Upload, Users,
  LogOut, ChevronLeft, Menu
} from 'lucide-react';
import { useState } from 'react';

const navigation = [
  { name: '数据统计', href: '/stats', icon: BarChart3, permission: 'view_stats' },
  { name: '数据包', href: '/packets', icon: FileSearch, permission: 'list_packets' },
  { name: '标签', href: '/tags', icon: Tags, permission: 'create_tag' },
  { name: '数据上传', href: '/packets/upload', icon: Upload, permission: 'upload_packet' },
  { name: '用户管理', href: '/users', icon: Users, permission: 'manage_users' },
];

export function Sidebar() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const filteredNav = navigation.filter((item) => {
    if (!user) return false;
    return hasPermission(user.role, item.permission);
  });

  return (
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
          const isActive = location.pathname === item.href ||
            (item.href !== '/stats' && location.pathname.startsWith(item.href));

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
            "flex items-center gap-3 px-3 py-2.5 rounded-lg",
            collapsed ? "justify-center" : ""
          )}
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-sm font-medium flex-shrink-0">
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
            <button
              onClick={logout}
              className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors"
              title="退出登录"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
