import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";
import { clearStoredAuth, getStoredAuth, setStoredAuth } from "./auth-storage";

const AuthContext = createContext(null);

export function getHomeRouteForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "teacher") return "/teacher";
  return "/dashboard";
}

export function AuthProvider({ children }) {
  const initial = getStoredAuth();
  const [user, setUser] = useState(initial?.user || null);
  const [token, setToken] = useState(initial?.token || null);
  const [isCheckingSession, setIsCheckingSession] = useState(Boolean(initial?.token));

  const clearSession = useCallback(() => {
    clearStoredAuth();
    setUser(null);
    setToken(null);
  }, []);

  useEffect(() => {
    let active = true;

    async function verifyExistingSession() {
      const stored = getStoredAuth();
      if (!stored?.token) {
        if (active) setIsCheckingSession(false);
        return;
      }

      try {
        const res = await api.auth.me();
        if (!active) return;
        const verifiedUser = res?.data?.user || stored.user;
        setUser(verifiedUser);
        setToken(stored.token);
        setStoredAuth(
          { token: stored.token, user: verifiedUser, expiresAt: stored.expiresAt },
          stored.rememberMe !== false,
        );
      } catch (err) {
        if (!active) return;
        if (err?.status === 401 || err?.status === 403 || err?.status === 503) {
          clearSession();
        }
      } finally {
        if (active) setIsCheckingSession(false);
      }
    }

    verifyExistingSession();

    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener("campushub:unauthorized", handleUnauthorized);
    return () => {
      active = false;
      window.removeEventListener("campushub:unauthorized", handleUnauthorized);
    };
  }, [clearSession]);

  const login = useCallback(async ({ identifier, password, role, rememberMe = true }) => {
    const res = await api.auth.login({ identifier, password, role, rememberMe });
    const session = res?.data;
    if (!session?.token || !session?.user) {
      throw new Error("Unexpected login response from server.");
    }
    setStoredAuth(session, rememberMe);
    setToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const register = useCallback(async ({ name, email, password, role, department, rememberMe = true }) => {
    const res = await api.auth.register({ name, email, password, role, department, rememberMe });
    const session = res?.data;
    if (!session?.token || !session?.user) {
      throw new Error("Unexpected registration response from server.");
    }
    setStoredAuth(session, rememberMe);
    setToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const loginWithGoogle = useCallback(async (credential, rememberMe = true) => {
    const res = await api.auth.googleLogin(credential, rememberMe);
    const session = res?.data;
    if (!session?.token || !session?.user) {
      throw new Error("Unexpected Google login response from server.");
    }
    setStoredAuth(session, rememberMe);
    setToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredAuth()?.token) {
        await api.auth.logout();
      }
    } catch {
      // Clear client session even if server request fails
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isCheckingSession,
        login,
        register,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
