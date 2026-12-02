import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, TOKEN_KEY, setUnauthorizedHandler } from '../services/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const clear = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clear);
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api.get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(clear)
      .finally(() => setLoading(false));
  }, [clear]);

  const accept = (data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    return data.user;
  };

  const value = useMemo(() => ({
    user,
    loading,
    login: async (email, password) => accept((await api.post('/auth/login', { email, password })).data),
    register: async (payload) => accept((await api.post('/auth/register', payload)).data),
    logout: async () => {
      try { await api.post('/auth/logout'); } catch { /* token may already be invalid */ }
      clear();
    },
    updateUser: setUser,
  }), [user, loading, clear]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
