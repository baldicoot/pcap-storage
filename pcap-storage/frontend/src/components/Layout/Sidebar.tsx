import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import { FileSearch, Upload, Tags, Users, BarChart3 } from 'lucide-react';

const navigation = [
  { name: '数据包', href: '/packets', icon: FileSearch, permission: 'list_packets' },
  { name: '上传', href: '/packets/upload', icon: Upload, permission: 'upload_packet' },
  { name: '标签', href: '/tags', icon: Tags, permission: 'create_tag' },
  { name: '用户', href: '/users', icon: Users, permission: 'manage_users' },
  { name: '统计', href: '/stats', icon: BarChart3, permission: 'view_stats' },
];

export function Sidebar() {
  const location = useLocation();
  const { user } = useAuth();

  return (
    <div className="flex flex-col w-64 bg-gray-900 text-white">
      <div className="p-4 text-xl font-bold">PCAP Storage</div>
      <nav className="flex-1 px-2 py-4 space-y-1">
        {navigation.map((item) => {
          if (user && !hasPermission(user.role, item.permission)) return null;
          const isActive = location.pathname === item.href;
          return (
            <Link
              key={item.name}
              to={item.href}
              className={cn(
                'flex items-center px-4 py-2 text-sm rounded-lg',
                isActive ? 'bg-blue-600' : 'hover:bg-gray-800'
              )}
            >
              <item.icon className="w-5 h-5 mr-3" />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
