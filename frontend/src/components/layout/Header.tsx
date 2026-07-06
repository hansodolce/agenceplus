import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { cn, getInitials } from '@/lib/utils';
import { useUIStore } from '@/stores/uiStore';
import { useAuthStore } from '@/stores/authStore';
import { agenciesApi } from '@/services/api';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';
import * as Avatar from '@radix-ui/react-avatar';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronDown } from 'lucide-react';
import * as Select from '@radix-ui/react-select';
import {
  Menu,
  Search,
  Sun,
  Moon,
  User,
  Settings,
  LogOut,
  Building2,
} from 'lucide-react';

export function Header() {
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  const theme = useUIStore((state) => state.theme);
  const toggleTheme = useUIStore((state) => state.toggleTheme);
  const user = useAuthStore((state) => state.user);
  const selectedAgencyId = useAuthStore((state) => state.selectedAgencyId);
  const setSelectedAgencyId = useAuthStore((state) => state.setSelectedAgencyId);
  const logout = useAuthStore((state) => state.logout);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [agencies, setAgencies] = useState<{ id: string; name: string }[]>([]);
  const [showAgencySelector, setShowAgencySelector] = useState(false);

  const roleLabels: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    AGENCY_ADMIN: 'Administrateur',
    AGENCY_MANAGER: 'Gestionnaire',
    AGENCY_AGENT: 'Agent',
  };

  useEffect(() => {
    const fetchAgencies = async () => {
      try {
        const response = await agenciesApi.list();
        setAgencies(response.data.data);
      } catch (error) {
        console.error('Failed to fetch agencies:', error);
      }
    };

    if (user && user.role === 'SUPER_ADMIN') {
      fetchAgencies();
    }
  }, [user?.role]);

  const selectedAgency = agencies.find(a => a.id === selectedAgencyId)
    || (user?.agency ? { id: user.agency.id, name: user.agency.name } : { id: '', name: 'Mon agence' });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showAgencySelector && !(event.target as Element).closest('.relative')) {
        setShowAgencySelector(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [showAgencySelector]);

  return (
    <header className="sticky top-0 z-50 h-14 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex items-center justify-between h-full px-4 gap-4">
        {/* Left: Hamburger + Search */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <Link to="/app/dashboard" className="flex items-center gap-2 shrink-0">
            <img
              src="/pwa-icon.svg"
              alt="Logo AgencePlus"
              className="h-8 w-8 rounded-lg"
            />
            <span className="hidden lg:inline font-semibold tracking-tight">
              AgencePlus
            </span>
          </Link>

          <button
            onClick={toggleSidebar}
            className="p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden sm:flex items-center gap-2 flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Rechercher..."
                className="flex h-9 w-full rounded-md border border-input bg-transparent pl-9 pr-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1">
          {/* Notifications */}
          <NotificationDropdown />

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
          >
            {theme === 'light' ? (
              <Moon className="h-5 w-5" />
            ) : (
              <Sun className="h-5 w-5" />
            )}
          </button>

          {/* Agency Selector (for SUPER_ADMIN) */}
          {user?.role === 'SUPER_ADMIN' && (
            <div className="relative">
              <button
                onClick={() => setShowAgencySelector(!showAgencySelector)}
                className="flex items-center gap-1 px-3 py-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
              >
                <Building2 className="h-4 w-4" />
                <span className="hidden md:inline max-w-[150px] truncate">
                  {selectedAgency.name}
                </span>
                <ChevronDown className="h-4 w-4" />
              </button>
              {showAgencySelector && (
                <div className="absolute right-0 mt-2 w-64 bg-popover border rounded-md shadow-lg z-50">
                  <div className="p-2">
                    <div
                      className={`px-2 py-1.5 text-sm rounded-sm cursor-pointer hover:bg-accent ${selectedAgencyId === null ? 'bg-accent text-accent-foreground' : ''}`}
                      onClick={() => {
                        setSelectedAgencyId(null);
                        setShowAgencySelector(false);
                      }}
                    >
                      Mon agence
                    </div>
                    {agencies.map((agency) => (
                      <div
                        key={agency.id}
                        className={`px-2 py-1.5 text-sm rounded-sm cursor-pointer hover:bg-accent ${selectedAgencyId === agency.id ? 'bg-accent text-accent-foreground' : ''}`}
                        onClick={() => {
                          setSelectedAgencyId(agency.id);
                          setShowAgencySelector(false);
                        }}
                      >
                        {agency.name}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User dropdown */}
          <DropdownMenu.Root open={dropdownOpen} onOpenChange={setDropdownOpen}>
            <DropdownMenu.Trigger asChild>
              <button className="flex items-center gap-2 ml-2 p-1 rounded-md hover:bg-accent transition-colors">
                <Avatar.Root className="inline-flex h-8 w-8 select-none items-center justify-center overflow-hidden rounded-full bg-primary">
                  <Avatar.Fallback className="text-xs font-medium text-primary-foreground">
                    {user ? getInitials(user.firstName, user.lastName) : '??'}
                  </Avatar.Fallback>
                </Avatar.Root>
                <div className="hidden md:flex flex-col items-start text-left">
                  <span className="text-sm font-medium leading-tight">
                    {user?.firstName} {user?.lastName}
                  </span>
                  <span className="text-xs text-muted-foreground leading-tight">
                    {user ? roleLabels[user.role] || user.role : ''}
                  </span>
                </div>
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className={cn(
                  'z-50 min-w-[14rem] overflow-hidden rounded-lg border bg-popover p-1 text-popover-foreground shadow-md',
                  'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95'
                )}
              >
                <div className="flex items-center gap-3 px-2 py-2 mb-1">
                  <Avatar.Root className="inline-flex h-9 w-9 select-none items-center justify-center overflow-hidden rounded-full bg-primary">
                    <Avatar.Fallback className="text-sm font-medium text-primary-foreground">
                      {user ? getInitials(user.firstName, user.lastName) : '??'}
                    </Avatar.Fallback>
                  </Avatar.Root>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">
                      {user?.firstName} {user?.lastName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {user?.email}
                    </span>
                  </div>
                </div>

                <DropdownMenu.Separator className="h-px bg-border my-1" />

                <DropdownMenu.Item asChild>
                  <Link
                    to="/app/settings"
                    className="flex items-center gap-2 px-2 py-1.5 text-sm rounded-sm outline-none cursor-pointer hover:bg-accent hover:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                  >
                    <User className="h-4 w-4" />
                    Mon profil
                  </Link>
                </DropdownMenu.Item>
                <DropdownMenu.Item asChild>
                  <Link
                    to="/app/settings"
                    className="flex items-center gap-2 px-2 py-1.5 text-sm rounded-sm outline-none cursor-pointer hover:bg-accent hover:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                  >
                    <Settings className="h-4 w-4" />
                    Paramètres
                  </Link>
                </DropdownMenu.Item>

                <DropdownMenu.Separator className="h-px bg-border my-1" />

                <DropdownMenu.Item
                  onClick={logout}
                  className="flex items-center gap-2 px-2 py-1.5 text-sm rounded-sm outline-none cursor-pointer text-destructive hover:bg-destructive/10 data-[highlighted]:bg-destructive/10"
                >
                  <LogOut className="h-4 w-4" />
                  Déconnexion
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
    </header>
  );
}
