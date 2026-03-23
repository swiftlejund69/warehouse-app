import { createContext, useContext } from 'react';
import { Profile } from '../types/database';

export interface AuthState {
  user: Profile | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithPin: (pin: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthState>({
  user: null,
  isLoading: true,
  signIn: async () => {},
  signInWithPin: async () => {},
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);
