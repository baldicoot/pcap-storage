import { useAuth } from '@/hooks/useAuth';
import { LogOut } from 'lucide-react';

export function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="flex items-center justify-between h-16 px-6 bg-white border-b">
      <div className="text-sm text-gray-500">
        {user?.username} ({user?.role})
      </div>
      <button
        onClick={logout}
        className="flex items-center px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
      >
        <LogOut className="w-4 h-4 mr-2" />
        登出
      </button>
    </header>
  );
}
