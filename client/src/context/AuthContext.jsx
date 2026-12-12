import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as authApi from "../api/auth.js";
import { getApiError } from "../api/http.js";
import { clearAccessToken, getAccessToken, setAccessToken } from "../lib/session.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getAccessToken()));
  const [sessionError, setSessionError] = useState("");

  const clearSession = useCallback(() => {
    clearAccessToken();
    setUser(null);
    setSessionError("");
    setLoading(false);
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setLoading(false);
      return null;
    }

    setLoading(true);
    setSessionError("");
    try {
      const { user: currentUser } = await authApi.me();
      setUser(currentUser);
      return currentUser;
    } catch (error) {
      if (error.response?.status !== 401) {
        setSessionError(getApiError(error, "Unable to verify your session."));
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => clearSession();
    window.addEventListener("clientflow:unauthorized", handleUnauthorized);
    void refreshCurrentUser();
    return () => window.removeEventListener("clientflow:unauthorized", handleUnauthorized);
  }, [clearSession, refreshCurrentUser]);

  const authenticate = useCallback(async (request) => {
    const response = await request();
    setAccessToken(response.token);
    setUser(response.user);
    setSessionError("");
    return response.user;
  }, []);

  const login = useCallback((credentials) => authenticate(() => authApi.login(credentials)), [authenticate]);
  const register = useCallback((details) => authenticate(() => authApi.register(details)), [authenticate]);

  const value = useMemo(() => ({
    user,
    loading,
    sessionError,
    login,
    register,
    logout: clearSession,
    refreshCurrentUser,
    updateUser: setUser,
  }), [user, loading, sessionError, login, register, clearSession, refreshCurrentUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
