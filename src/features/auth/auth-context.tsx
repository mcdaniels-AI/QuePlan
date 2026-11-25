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
import { useQueryClient } from '@tanstack/react-query';
import { env, storageKeys } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import { api, userApi } from '@/lib/api';
import { localApi } from '@/lib/api/local';
import { readJson, readSavedFilters, writeJson, removeKey } from '@/lib/api/local-store';
import type { AppUser, Profile } from '@/types';

interface AuthContextValue {
  user: AppUser | null;
  profile: Profile | null;
  loading: boolean;
  /** Staff access: full admins and restricted editors. */
  isAdmin: boolean;
  /** Owner-level controls: roles, flags and candidate approvals. */
  isFullAdmin: boolean;
  signInWithMagicLink: (email: string) => Promise<{ error?: string }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signInDemo: (role: 'user' | 'editor' | 'admin', email?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readDemoUser(): AppUser | null {
  return readJson<AppUser | null>(storageKeys.demoUser, null);
}

async function fetchRole(userId: string): Promise<AppUser['role']> {
  if (!supabase) return 'user';
  const { data, error } = await supabase.from('user_roles').select('role').eq('user_id', userId);
  if (error || !data) return 'user';
  const roles = (data as unknown as { role: AppUser['role'] }[]).map((row) => row.role);
  if (roles.includes('admin')) return 'admin';
  if (roles.includes('editor')) return 'editor';
  return 'user';
}

async function ensureRemoteProfile(): Promise<void> {
  if (!supabase) return;
  // The DB trigger creates a profile; this heals older accounts and keeps email in sync.
  await api.updateProfile({}).catch(() => undefined);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AppUser | null>(() =>
    env.isSupabaseConfigured ? null : readDemoUser(),
  );
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(env.isSupabaseConfigured);
  const hydratedRef = useRef<string | null>(null);

  const loadLocalProfile = useCallback(async () => {
    const localProfile = await localApi.getProfile();
    if (localProfile) setProfile(localProfile);
  }, []);

  const migrateAnonymousData = useCallback(
    async (signedInUser: AppUser) => {
      if (!env.isSupabaseConfigured || signedInUser.isDemo) return;
      const [actions, localFilters] = await Promise.all([
        localApi.getActions(),
        Promise.resolve(readSavedFilters()),
      ]);
      if (Object.keys(actions).length > 0) {
        await userApi(signedInUser)
          .mergeActions(actions)
          .catch(() => undefined);
      }
      if (localFilters) {
        const remoteProfile = await userApi(signedInUser)
          .getProfile()
          .catch(() => null);
        if (remoteProfile && !remoteProfile.savedFilters) {
          await userApi(signedInUser)
            .updateProfile({ savedFilters: localFilters })
            .catch(() => undefined);
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['actions'] });
      await queryClient.invalidateQueries({ queryKey: ['deck'] });
      await queryClient.invalidateQueries({ queryKey: ['saved'] });
    },
    [queryClient],
  );

  const hydrateCloudUser = useCallback(
    async (id: string, email: string) => {
      if (hydratedRef.current === id) return;
      hydratedRef.current = id;
      const role = await fetchRole(id);
      const signedIn: AppUser = { id, email, role, isDemo: false };
      await ensureRemoteProfile();
      const remoteProfile = await userApi(signedIn)
        .getProfile()
        .catch(() => null);
      setUser(signedIn);
      setProfile(remoteProfile);
      await migrateAnonymousData(signedIn);
    },
    [migrateAnonymousData],
  );

  useEffect(() => {
    if (!env.isSupabaseConfigured || !supabase) {
      void loadLocalProfile();
      return;
    }

    void supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        void hydrateCloudUser(data.session.user.id, data.session.user.email ?? '').finally(() =>
          setLoading(false),
        );
      } else {
        setLoading(false);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        hydratedRef.current = null;
        setUser(null);
        setProfile(null);
        return;
      }
      if (session?.user) {
        window.setTimeout(() => {
          void hydrateCloudUser(session.user.id, session.user.email ?? '');
        }, 0);
      }
    });

    return () => subscription.subscription.unsubscribe();
  }, [hydrateCloudUser, loadLocalProfile]);

  const signInWithMagicLink = useCallback(async (email: string) => {
    if (!supabase) {
      const demoUser: AppUser = {
        id: 'demo-user',
        email,
        role: email.toLowerCase().includes('admin') ? 'admin' : 'user',
        isDemo: true,
      };
      writeJson(storageKeys.demoUser, demoUser);
      setUser(demoUser);
      await localApi.updateProfile({});
      setProfile(await localApi.getProfile());
      return {};
    }
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin, shouldCreateUser: true },
    });
    return error ? { error: error.message } : {};
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      const demoUser: AppUser = {
        id: 'demo-user',
        email: 'demo@queplan.app',
        role: 'user',
        isDemo: true,
      };
      writeJson(storageKeys.demoUser, demoUser);
      setUser(demoUser);
      await localApi.updateProfile({});
      setProfile(await localApi.getProfile());
      return {};
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    return error ? { error: error.message } : {};
  }, []);

  const signInDemo = useCallback(async (role: 'user' | 'editor' | 'admin', email?: string) => {
    const defaultEmail =
      role === 'admin'
        ? 'admin@queplan.app'
        : role === 'editor'
          ? 'editor@queplan.app'
          : 'demo@queplan.app';
    const demoUser: AppUser = {
      id: role === 'user' ? 'demo-user' : `demo-${role}`,
      email: email ?? defaultEmail,
      role,
      isDemo: true,
    };
    writeJson(storageKeys.demoUser, demoUser);
    setUser(demoUser);
    await localApi.updateProfile({});
    setProfile(await localApi.getProfile());
  }, []);

  const signOut = useCallback(async () => {
    if (supabase && !user?.isDemo) {
      await supabase.auth.signOut();
    } else {
      removeKey(storageKeys.demoUser);
    }
    hydratedRef.current = null;
    setUser(null);
    setProfile(null);
    await queryClient.invalidateQueries();
  }, [queryClient, user]);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    const next = await userApi(user).getProfile();
    setProfile(next);
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      isAdmin: user?.role === 'admin' || user?.role === 'editor',
      isFullAdmin: user?.role === 'admin',
      signInWithMagicLink,
      signInWithGoogle,
      signInDemo,
      signOut,
      refreshProfile,
    }),
    [
      user,
      profile,
      loading,
      signInWithMagicLink,
      signInWithGoogle,
      signInDemo,
      signOut,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

/** Persist a profile patch locally and in Supabase when signed in. */
export function useUpdateProfile() {
  const { user, profile, refreshProfile } = useAuth();
  return useCallback(
    async (patch: Parameters<typeof api.updateProfile>[0]) => {
      await userApi(user).updateProfile(patch);
      if (profile) {
        await refreshProfile();
      }
    },
    [user, profile, refreshProfile],
  );
}
