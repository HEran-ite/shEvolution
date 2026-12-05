import { createContext, useEffect, useState, type ReactNode } from "react";

import type {
  AuthContextType,
  AuthUser,
  LoginCredentials,
  RegisterCredentials,
} from "../types/auth.types";

import { setAccessToken } from "../../../lib/api";
import * as authService from "../services/auth.service";

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);

type AuthProviderProps = {
  children: ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore the session and keep API Bearer token in sync for Evidence/Sync.
  useEffect(() => {
    const unsubscribe = authService.onAuthStateChange(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setAccessToken(accessToken);
        setIsLoading(false);
      },
    );

    return () => {
      unsubscribe();
      setAccessToken(null);
    };
  }, []);

  // Log in an existing user.
  async function login(credentials: LoginCredentials): Promise<void> {
    setIsLoading(true);

    try {
      const authenticatedUser = await authService.login(credentials);
      setUser(authenticatedUser);
    } finally {
      setIsLoading(false);
    }
  }

  async function register(credentials: RegisterCredentials): Promise<boolean> {
    setIsLoading(true);

    try {
      const hasSession = await authService.register(credentials);

      return hasSession;
    } finally {
      setIsLoading(false);
    }
  }

  // Send a password recovery email.
  async function resetPassword(email: string): Promise<void> {
    setIsLoading(true);

    try {
      await authService.resetPassword(email);
    } finally {
      setIsLoading(false);
    }
  }

  // Update the user's password.
  async function updatePassword(password: string): Promise<void> {
    setIsLoading(true);

    try {
      await authService.updatePassword(password);
    } finally {
      setIsLoading(false);
    }
  }

  // Log out the current user.
  async function logout(): Promise<void> {
    setIsLoading(true);

    try {
      // Encrypted chat ciphertext stays on-device; restores after she signs in again.
      await authService.logout();
      setUser(null);
      setAccessToken(null);
    } finally {
      setIsLoading(false);
    }
  }

  const value: AuthContextType = {
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    register,
    resetPassword,
    updatePassword,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
