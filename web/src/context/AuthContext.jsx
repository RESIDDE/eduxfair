import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

/** Calls the admin-login-code Edge Function. A failure has `error`, a message. */
async function adminLogin(body, fallback) {
  const { data, error } = await supabase.functions.invoke('admin-login-code', { body });
  if (!error && data?.ok) return data;
  // On a non-2xx the function's own explanation is in the response body.
  const reply = data ?? (await error?.context?.json?.().catch(() => null));
  return { error: reply?.error ?? fallback };
}

/**
 * Session, profile and institution membership.
 *
 * Which console a user sees is decided by `profiles.role` — but that is a
 * convenience, not the security boundary. Row-level security enforces access
 * regardless of what the client renders, so a student who somehow reached
 * /admin would simply see empty tables.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);
  // Whether the DATABASE treats this session as an admin: the role, plus a sign-in by emailed code.
  const [adminVerified, setAdminVerified] = useState(false);

  const loadProfile = useCallback(async (userId) => {
    if (!userId) {
      setProfile(null);
      setMemberships([]);
      setAdminVerified(false);
      return;
    }

    const [{ data: profileRow }, { data: memberRows }, { data: verified }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase
        .from('institution_members')
        .select('institution_id, member_role, institutions(*)')
        .eq('profile_id', userId),
      supabase.rpc('is_admin'),
    ]);

    setProfile(profileRow ?? null);
    setMemberships(memberRows ?? []);
    setAdminVerified(verified === true);
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await loadProfile(data.session?.user?.id);
      if (active) setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        // getSession() above already covers the restored session.
        if (!active || event === 'INITIAL_SESSION') return;
        // Deferred because supabase-js holds its auth lock during this
        // callback, and the queries in loadProfile need that lock. The session
        // is set last, so the router never sees one without its role and tells
        // an admin they are not one.
        setTimeout(async () => {
          await loadProfile(nextSession?.user?.id);
          if (active) setSession(nextSession);
        }, 0);
      },
    );

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadProfile]);

  /** Emails a sign-in code. Returns `{ challenge }`, or `{ error }`. */
  const sendAdminCode = useCallback(
    (email) => adminLogin(
      { action: 'send', email: email.trim() },
      'The code could not be sent. Please try again.',
    ),
    [],
  );

  /** Signs in. Returns a message on failure, null on success. */
  const verifyAdminCode = useCallback(async (challenge, code) => {
    const { session: opened, error } = await adminLogin(
      { action: 'verify', challenge, code },
      'The code could not be checked. Please try again.',
    );
    if (error) return error;
    const { error: sessionError } = await supabase.auth.setSession(opened);
    return sessionError ? 'Could not sign you in. Please request a new code.' : null;
  }, []);

  // Verification lapses after 12 hours. Asking again when someone returns to
  // the tab, and each minute while it stays open, shows the sign-in page rather
  // than a console of empty tables.
  useEffect(() => {
    if (!adminVerified) return undefined;
    const recheck = async () => {
      const { data } = await supabase.rpc('is_admin');
      if (data === false) setAdminVerified(false);
    };
    window.addEventListener('focus', recheck);
    const timer = setInterval(recheck, 60_000);
    return () => {
      window.removeEventListener('focus', recheck);
      clearInterval(timer);
    };
  }, [adminVerified]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setMemberships([]);
    setAdminVerified(false);
  }, []);

  const value = useMemo(() => {
    // One institution is the common case; the first membership is the active
    // one until there is a reason to build a switcher.
    const membership = memberships[0] ?? null;

    return {
      session,
      user: session?.user ?? null,
      profile,
      loading,
      role: profile?.role ?? null,
      isAdmin: profile?.role === 'admin',
      adminVerified,
      sendAdminCode,
      verifyAdminCode,
      isInstitution: profile?.role === 'institution_member',
      memberships,
      institution: membership?.institutions ?? null,
      institutionId: membership?.institution_id ?? null,
      isOwner: membership?.member_role === 'owner',
      refresh: () => loadProfile(session?.user?.id),
      signOut,
    };
  }, [session, profile, memberships, loading, adminVerified, loadProfile, sendAdminCode,
    verifyAdminCode, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
