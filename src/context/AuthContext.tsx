import React, { createContext, useContext, useEffect, useState } from 'react';
import type { SupabaseUser } from '../lib/supabase';
import { supabase } from '../lib/supabase';
import { workspaceApi } from '../lib/workspace';
import type { Profile, UserRole } from '../types/database';

type AppRole = UserRole | 'visitor';
type LoginResult = { success: boolean; error?: string };

interface AuthContextType {
  currentUser: Profile | null;
  role: AppRole;
  login: (email: string, password: string, requiredRole: UserRole) => Promise<LoginResult>;
  logout: () => Promise<void>;
  failedAttempts: number;
  lockoutUntil: number | null;
  authLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

async function profileFromUser(user: SupabaseUser): Promise<Profile | null> {
  const role = user.app_metadata?.role;
  if (role !== 'admin' && role !== 'member') return null;
  const now = new Date().toISOString();
  let fullNameMeta = user.user_metadata?.full_name;
  let teamMemberId: string | null = null;
  if (role === 'member') {
    const linkedMember = await workspaceApi.getLinkedMember(user.id);
    if (!linkedMember) return null;
    fullNameMeta = linkedMember.display_name;
    teamMemberId = linkedMember.id;
  }
  const fullName = typeof fullNameMeta === 'string' && fullNameMeta.trim()
    ? fullNameMeta : (user.email ?? 'INSPIRE Team User');
  return {
    id: user.id, email: user.email ?? '', full_name: fullName, role,
    status: 'active', must_change_password: false, preferred_language: 'en',
    preferred_theme: 'system', notification_prefs: {}, last_login_at: now,
    created_at: user.created_at ?? now, updated_at: now,
    ...(teamMemberId ? { team_member_id: teamMemberId } : {}),
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [role, setRole] = useState<AppRole>('visitor');
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    let applySequence = 0;
    const applyUser = async (user: SupabaseUser | null) => {
      const sequence = ++applySequence;
      if (!user) {
        if (mounted && sequence === applySequence) { setCurrentUser(null); setRole('visitor'); }
        return;
      }
      try {
        const profile = await profileFromUser(user);
        if (!mounted || sequence !== applySequence) return;
        setCurrentUser(profile);
        setRole(profile?.role ?? 'visitor');
      } catch (error) {
        console.error('Unable to load linked member profile:', error);
        if (mounted && sequence === applySequence) { setCurrentUser(null); setRole('visitor'); }
      }
    };

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (error) console.error('Unable to restore Supabase session:', error.message);
      await applyUser(data.session?.user ?? null);
      if (mounted) setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      await applyUser(session?.user ?? null);
      if (mounted) setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string, requiredRole: UserRole): Promise<LoginResult> => {
    const now = Date.now();
    if (lockoutUntil && now < lockoutUntil) {
      const remainingMinutes = Math.ceil((lockoutUntil - now) / 60000);
      return { success: false, error: `Too many failed attempts. Try again in ${remainingMinutes} minutes.` };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error || !data.user) {
      const attempts = failedAttempts + 1;
      setFailedAttempts(attempts);
      if (attempts >= 5) {
        setLockoutUntil(now + 15 * 60 * 1000);
        return { success: false, error: 'Too many failed attempts. Try again in 15 minutes.' };
      }
      return { success: false, error: error?.message || 'Invalid email or password.' };
    }

    let profile: Profile | null = null;
    try { profile = await profileFromUser(data.user); } catch (error) {
      console.error('Unable to load linked member profile:', error);
    }
    if (!profile || profile.role !== requiredRole) {
      await supabase.auth.signOut();
      setCurrentUser(null);
      setRole('visitor');
      return {
        success: false,
        error: requiredRole === 'admin'
          ? 'This account is not authorized as an admin. Contact the Super Admin.'
          : 'This account is not linked to an INSPIRE team profile. Ask the admin to link it from Team Members.',
      };
    }

    setCurrentUser(profile);
    setRole(profile.role);
    setFailedAttempts(0);
    setLockoutUntil(null);
    return { success: true };
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) console.error('Supabase sign out failed:', error.message);
    setCurrentUser(null);
    setRole('visitor');
  };

  return (
    <AuthContext.Provider value={{ currentUser, role, login, logout, failedAttempts, lockoutUntil, authLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
