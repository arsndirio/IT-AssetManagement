import { create } from 'zustand';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: {
    id: string;
    name: string;
  };
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  initialized: boolean;
  setAuth: (user: User, token: string) => void;
  clearAuth: () => void;
  setInitialized: (initialized: boolean) => void;
}

const LEGACY_AUTH_KEYS = ['access_token', 'user'];

export const clearLegacyAuthStorage = (): void => {
  if (typeof window === 'undefined') return;
  try {
    for (const key of LEGACY_AUTH_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Abaikan jika storage diblokir
  }
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  initialized: false,

  setAuth: (user, token) => {
    clearLegacyAuthStorage();
    set({ user, token, isAuthenticated: true, initialized: true });
  },

  clearAuth: () => {
    clearLegacyAuthStorage();
    set({ user: null, token: null, isAuthenticated: false, initialized: true });
  },

  setInitialized: (initialized) => {
    clearLegacyAuthStorage();
    set({ initialized });
  },
}));
