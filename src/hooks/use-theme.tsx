import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { storageKeys } from '@/lib/env';
import { readJson, writeJson } from '@/lib/api/local-store';
import { userApi } from '@/lib/api';
import { useAuth } from '@/features/auth/auth-context';
import type { ThemePreference } from '@/types';

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ThemePreference) => void;
  cycleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readTheme(): ThemePreference {
  const value = readJson<ThemePreference>(storageKeys.theme, 'system');
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [theme, setThemeState] = useState<ThemePreference>(readTheme);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);
  const appliedProfileTheme = useRef<string | null>(null);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    if (!profile || appliedProfileTheme.current === profile.id) return;
    appliedProfileTheme.current = profile.id;
    if (profile.theme && profile.theme !== theme) {
      setThemeState(profile.theme);
      writeJson(storageKeys.theme, profile.theme);
    }
  }, [profile, theme]);

  const setTheme = useCallback(
    (next: ThemePreference) => {
      setThemeState(next);
      writeJson(storageKeys.theme, next);
      if (user) {
        void userApi(user)
          .updateProfile({ theme: next })
          .catch(() => undefined);
      }
    },
    [user],
  );

  const cycleTheme = useCallback(() => {
    const order: ThemePreference[] = ['system', 'light', 'dark'];
    const index = order.indexOf(theme);
    const next = order[(index + 1) % order.length] ?? 'system';
    setTheme(next);
  }, [setTheme, theme]);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, cycleTheme }),
    [theme, resolvedTheme, setTheme, cycleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>');
  return context;
}
