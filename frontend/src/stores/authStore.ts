import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, AuthResponse } from '@/types';

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: User | null;
  isAuthenticated: boolean;
  selectedAgencyId: string | null;
  setAuth: (auth: AuthResponse) => void;
  setUser: (user: User) => void;
  setSelectedAgencyId: (agencyId: string | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
      selectedAgencyId: null,
      setAuth: (auth: AuthResponse) =>
        set((state) => ({
          token: auth.token,
          refreshToken: auth.refreshToken,
          user: auth.user,
          isAuthenticated: true,
          selectedAgencyId: state.user?.id === auth.user.id
            ? state.selectedAgencyId
            : auth.user.agency?.id ?? null,
        })),
      setUser: (user: User) => set({ user }),
      setSelectedAgencyId: (agencyId: string | null) => set({ selectedAgencyId: agencyId }),
      logout: () =>
        set({
          token: null,
          refreshToken: null,
          user: null,
          isAuthenticated: false,
          selectedAgencyId: null,
        }),
    }),
    {
      name: 'agenceplus-auth',
      partialize: (state) => ({
        token: state.token,
        refreshToken: state.refreshToken,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        selectedAgencyId: state.selectedAgencyId,
      }),
    }
  )
);
