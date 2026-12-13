import { useEffect, useState } from 'react';
import { Alert, Button, Field, Input } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const CODE_LENGTH = 8;
const RESEND_SECONDS = 30;

/**
 * Sign-in for the super admin console: an email address, then an emailed code.
 * There is no password, and no sign-up.
 *
 * `handle_new_user()` clamps the role a signup can request to student /
 * institution_member / educator, so an account created from this screen could
 * never reach this console anyway — the form would exist only to disappoint.
 * An admin is made by an existing admin, from the People page.
 *
 * This screen is not what keeps anyone out: is_admin() is true in the database
 * only for a session the code opened.
 */
export default function SignInPage() {
  const { user, sendAdminCode, verifyAdminCode } = useAuth();
  // Filled in when a 12-hour session has lapsed.
  const [email, setEmail] = useState(user?.email ?? '');
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function send() {
    setBusy(true);
    setError(null);
    const result = await sendAdminCode(email);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setCode('');
    setChallenge(result.challenge);
    setWait(RESEND_SECONDS);
  }

  function handleEmail(event) {
    event.preventDefault();
    send();
  }

  async function handleCode(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const message = await verifyAdminCode(challenge, code);
    // On success the router swaps this page for the console.
    if (!message) return;
    setBusy(false);
    setError(message);
    setCode('');
  }

  function useAnotherEmail() {
    setChallenge(null);
    setError(null);
    setWait(0);
  }

  return (
    <div className="aurora h-full overflow-auto grid place-items-center px-6 py-10">
      <div className="panel p-6 sm:p-8 w-full max-w-[420px] animate-enter">
        <div className="flex w-fit items-center gap-3">
          <img src="/logo.png" alt="Eduxfair logo" className="size-12 rounded-2xl shadow-sm object-contain bg-white p-1" />
          <div>
            <div className="text-lg font-bold leading-tight">Eduxfair</div>
            <div className="text-xs text-subtle">Super admin</div>
          </div>
        </div>

        <h1 className="mt-8 text-lg font-bold tracking-tight">
          {challenge ? 'Check your email' : 'Sign in'}
        </h1>
        <p className="mt-2 leading-relaxed text-muted" aria-live="polite">
          {challenge ? (
            <>
              If <span className="font-semibold text-ink">{email.trim()}</span> is an
              admin account, an {CODE_LENGTH}-digit code is on its way to it. It works
              for 10 minutes.
            </>
          ) : (
            'Enter your email and we will send you a code. No password needed.'
          )}
        </p>

        {error && (
          <div className="mt-5">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        {challenge ? (
          <form key="code" onSubmit={handleCode} className="mt-7 flex flex-col gap-4">
            <Field label="Code">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder={'0'.repeat(CODE_LENGTH)}
                autoFocus
                required
              />
            </Field>
            <Button type="submit" loading={busy} disabled={code.length !== CODE_LENGTH} className="mt-2 w-full">
              Sign in
            </Button>
          </form>
        ) : (
          <form key="email" onSubmit={handleEmail} className="mt-7 flex flex-col gap-4">
            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@eduxfair.com"
                autoComplete="email"
                required
              />
            </Field>
            <Button type="submit" loading={busy} className="mt-2 w-full">
              Email me a code
            </Button>
          </form>
        )}

        {challenge ? (
          <div className="mt-6 flex justify-between text-xs text-subtle">
            <button type="button" onClick={send} disabled={busy || wait > 0} className="cursor-pointer hover:text-ink disabled:cursor-default disabled:opacity-60">
              {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
            </button>
            <button type="button" onClick={useAnotherEmail} className="cursor-pointer hover:text-ink">
              Use another email
            </button>
          </div>
        ) : (
          <p className="mt-6 text-center text-xs leading-relaxed text-subtle">
            Students and institutions use the Eduxfair app, not this
            console. Admin accounts are created by an existing admin.
          </p>
        )}
      </div>
    </div>
  );
}
