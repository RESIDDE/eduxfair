// Passwordless sign-in for the admin console, in two calls:
//
//   { action: 'send', email }             -> { ok, challenge }
//   { action: 'verify', challenge, code } -> { ok, session }
//
// Callers are signed out, so nothing here trusts them. `send` answers the same
// way whether or not the address is an admin's. The code is checked in the
// database, and only a session opened here is recorded in admin_sessions, which
// is what makes is_admin() true.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { adminClient, json, preflight, sendEmail } from '../_shared/deps.ts';
import { codeEmail } from '../_shared/email.ts';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Only for a token GoTrue has just handed us. */
function sessionIdFrom(accessToken: string): string {
  const payload = accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(payload)).session_id;
}

async function send(email: string) {
  const db = adminClient();
  const { data, error } = await db.rpc('start_admin_login', { p_email: email });
  if (error) {
    // P0001 is our own raise, written for people. Anything else is not.
    if (error.code === 'P0001') return json({ ok: false, error: error.message }, 429);
    console.error('start_admin_login failed:', error);
    return json({ ok: false, error: 'Could not create a code. Please try again.' }, 500);
  }

  // Not an admin: a challenge that no code will ever match.
  if (!data) return json({ ok: true, challenge: crypto.randomUUID() });

  const sent = await sendEmail({
    to: data.email,
    // The code stays out of the subject, which shows on locked phones.
    subject: 'Your Eduxfair admin sign-in code',
    html: codeEmail({
      code: data.code,
      title: 'Admin sign-in code',
      intro: 'Enter this code to sign in to the Eduxfair admin dashboard. It works for 10 minutes.',
      note: 'Not signing in right now? Ignore this email, and never share the code. Anyone who has it can sign in as you.',
      recipient: data.email,
    }),
  });
  if (!sent.ok) {
    return json({ ok: false, error: 'The code could not be emailed. Please try again.' }, 502);
  }
  return json({ ok: true, challenge: data.challenge });
}

async function verify(challenge: string, code: string) {
  const db = adminClient();
  const { data: result, error } = await db.rpc('check_admin_login', {
    p_challenge: challenge,
    p_code: code,
  });
  if (error) {
    console.error('check_admin_login failed:', error);
    return json({ ok: false, error: 'The code could not be checked. Please try again.' }, 500);
  }
  if (result.ok !== true) return json({ ok: false, error: result.error }, 400);

  // The code is spent, so any failure from here needs a new one.
  const failed = (step: string, detail: unknown) => {
    console.error(`admin sign-in failed at ${step}:`, detail);
    return json({ ok: false, error: 'Could not sign you in. Please request a new code.' }, 500);
  };

  // generateLink emails nothing. Its token is exchanged for a session here and
  // never leaves this function.
  const link = await db.auth.admin.generateLink({ type: 'magiclink', email: result.email });
  if (link.error) return failed('generateLink', link.error);

  const auth = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data: opened, error: openError } = await auth.auth.verifyOtp({
    type: 'magiclink',
    token_hash: link.data.properties.hashed_token,
  });
  const session = opened?.session;
  if (openError || !session) return failed('verifyOtp', openError);
  if (session.user.id !== result.profile_id) return failed('account check', 'different account');

  const { error: recordError } = await db.from('admin_sessions').insert({
    session_id: sessionIdFrom(session.access_token),
    profile_id: result.profile_id,
  });
  if (recordError) return failed('admin_sessions', recordError);

  return json({
    ok: true,
    session: { access_token: session.access_token, refresh_token: session.refresh_token },
  });
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405);

  const body = await req.json().catch(() => null);
  if (body?.action === 'send' && typeof body.email === 'string' && body.email.trim()) {
    return send(body.email);
  }
  if (body?.action === 'verify' && typeof body.code === 'string' && UUID.test(body.challenge ?? '')) {
    return verify(body.challenge, body.code);
  }
  return json({ ok: false, error: 'Please start again.' }, 400);
});
