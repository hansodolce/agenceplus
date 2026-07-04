import { Outlet } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/uiStore';
import { useSocket } from '@/hooks/useSocket';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

export function AppLayout() {
  useSocket();
  const sidebarOpen = useUIStore((state) => state.sidebarOpen);
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  const setSidebarOpen = useUIStore((state) => state.setSidebarOpen);

  return (
    <div className="min-h-screen">
      <Sidebar onClose={() => setSidebarOpen(false)} />

      <div className="flex flex-col min-h-screen lg:ml-64">
        <Header />
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
