// ============================================================================
// AuthContext — holds { token, user } and persists them to AsyncStorage.
// On mount it bootstraps from storage (and optionally validates via getMe()).
// AppNavigator switches between the Auth stack and App stack based on `token`.
// ============================================================================
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { setAuthToken, getMe } from '../api/client';

const TOKEN_KEY = '@relife/token';
const USER_KEY = '@relife/user';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  // True while we read AsyncStorage at startup; the Splash screen shows until done.
  const [bootstrapping, setBootstrapping] = useState(true);

  // ---- bootstrap from storage ----
  useEffect(() => {
    (async () => {
      try {
        const [storedToken, storedUser] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (storedToken) {
          setAuthToken(storedToken);
          setToken(storedToken);
          if (storedUser) setUser(JSON.parse(storedUser));

          // Optional: validate the token. Only a 401 logs us out — a network
          // error (server down) must NOT nuke a valid session mid-demo.
          try {
            const me = await getMe();
            if (me && me.user_id) {
              setUser(me);
              await AsyncStorage.setItem(USER_KEY, JSON.stringify(me));
            }
          } catch (e) {
            if (e?.status === 401) {
              await clearStorage();
              setAuthToken(null);
              setToken(null);
              setUser(null);
            }
            // else: keep the stored session (server unreachable / mock offline).
          }
        }
      } catch (e) {
        // Ignore storage errors — fall through to the login screen.
      } finally {
        setBootstrapping(false);
      }
    })();
  }, []);

  const clearStorage = async () => {
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
  };

  const login = useCallback(async (newToken, newUser) => {
    setAuthToken(newToken);
    setToken(newToken);
    setUser(newUser);
    await AsyncStorage.multiSet([
      [TOKEN_KEY, newToken],
      [USER_KEY, JSON.stringify(newUser)],
    ]);
  }, []);

  const logout = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    await clearStorage();
  }, []);

  return (
    <AuthContext.Provider value={{ token, user, bootstrapping, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

export default AuthContext;
