import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/Layout/AppLayout';
import { LoginPage } from '@/features/auth/LoginPage';
import { PacketListPage } from '@/features/packets/PacketListPage';
import { PacketDetailPage } from '@/features/packets/PacketDetailPage';
import { UploadPage } from '@/features/packets/UploadPage';
import { TagManagementPage } from '@/features/tags/TagManagementPage';
import { UserManagementPage } from '@/features/users/UserManagementPage';
import { StatsPage } from '@/features/stats/StatsPage';

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500" />
      </div>
    );
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/stats" />} />
        <Route path="packets" element={<PacketListPage />} />
        <Route path="packets/:id" element={<PacketDetailPage />} />
        <Route path="packets/upload" element={<UploadPage />} />
        <Route path="tags" element={<TagManagementPage />} />
        <Route path="users" element={<UserManagementPage />} />
        <Route path="stats" element={<StatsPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
