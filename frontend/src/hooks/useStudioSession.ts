import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api";
import type { AuthUser } from "../types/api";

export type StudioUser = AuthUser;

export function useStudioSession() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const restoreSession = useCallback(async () => {
    setLoading(true);
    try {
      const me = await api.auth.me();
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  const login = useCallback(
    async (email: string, password: string, rememberMe = true) => {
      const res = await api.auth.login(email, password, rememberMe);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const register = useCallback(
    async (
      username: string,
      email: string,
      password: string,
      acceptTerms = true,
      rememberMe = true
    ) => {
      const res = await api.auth.register(
        username,
        email,
        password,
        acceptTerms,
        rememberMe
      );
      setUser(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      // Clear local React state even if session already expired
    } finally {
      setUser(null);
    }
  }, []);

  return {
    user,
    loading,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
    restoreSession,
  };
}
