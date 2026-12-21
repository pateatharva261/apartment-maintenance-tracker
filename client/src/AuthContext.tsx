import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type Profile, type Session } from './api';
import { clearToken, getToken, saveToken, sessionKey } from './token';

type Auth = { profile: Profile | null; login: (session: Session) => void; logout: () => void };
const AuthContext = createContext<Auth | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthProvider is missing.');
  return auth;
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(Boolean(getToken()));
  const [error, setError] = useState('');
  function login({ token, user, flat }: Session) {
    saveToken(token);
    setProfile({ user, flat });
    setError('');
  }
  function logout() {
    clearToken();
    setProfile(null);
    setError('');
    setLoading(false);
  }
  useEffect(() => {
    let active = true;
    function restore() {
      const token = getToken();
      setProfile(null);
      setError('');
      setLoading(Boolean(token));
      if (token)
        void api
          .me()
          .then((p) => {
            if (active && token === getToken()) setProfile(p);
          })
          .catch(() => {
            if (active && token === getToken()) setError('Could not reach Haven. Check your connection.');
          })
          .finally(() => {
            if (active && token === getToken()) setLoading(false);
          });
    }
    const sync = (e: StorageEvent) => {
      if (e.key === sessionKey || !e.key) restore();
    };
    window.addEventListener('storage', sync);
    window.addEventListener('haven:expired', logout);
    restore();
    return () => {
      active = false;
      window.removeEventListener('storage', sync);
      window.removeEventListener('haven:expired', logout);
    };
  }, []);
  if (loading) return <div className="table-state">Opening Haven…</div>;
  if (error)
    return (
      <div className="table-state">
        {error} <button onClick={() => location.reload()}>Retry</button>{' '}
        <button onClick={logout}>Sign out</button>
      </div>
    );
  return <AuthContext.Provider value={{ profile, login, logout }}>{children}</AuthContext.Provider>;
}
