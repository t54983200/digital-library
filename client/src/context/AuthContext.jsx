import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAccessToken, setUnauthorizedHandler } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAccessToken(null);
      setUser(null);
    });
  }, []);

  useEffect(() => {
    let active = true;

    api.refresh()
      .then((data) => {
        if (!active) return;
        setAccessToken(data.token);
        setUser(data.user);
      })
      .catch(() => {
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const persistSession = useCallback((data) => {
    setAccessToken(data.token);
    setUser(data.user);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const data = await api.login(email, password);
      persistSession(data);
      return data.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async (name, email, password) => {
      const data = await api.register(name, email, password);
      persistSession(data);
      return data.user;
    },
    [persistSession]
  );

  const updateSession = useCallback((data) => {
    setAccessToken(data.token);
    setUser(data.user);
  }, []);

  const updateUser = useCallback((nextUser) => setUser(nextUser), []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // The local session is cleared even if the server is unreachable.
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      updateSession,
      updateUser,
    }),
    [user, loading, login, register, logout, updateSession, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}