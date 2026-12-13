import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, Moon, Search, ShieldCheck, Sun, X } from 'lucide-react';
import ErrorBoundary from '../../components/ErrorBoundary';
import { AvatarRing, GlassIconButton, pillClass } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../lib/theme';

// Five tabs, because thirteen do not scan. Each holds the pages that answer one
// question — what needs me, who is here, what are they doing — and those pages
// appear as pills beside the title once you are inside it.
const NAV = [
  { label: 'Overview', pages: [{ to: '/admin', label: 'Overview' }] },
  {
    label: 'Review',
    pages: [
      { to: '/admin/verification', label: 'Verification' },
      { to: '/admin/moderation', label: 'Reports' },
    ],
  },
  {
    label: 'Platform',
    pages: [
      { to: '/admin/people', label: 'People' },
      { to: '/admin/institutions', label: 'Institutions' },
      { to: '/admin/spaces', label: 'Live Spaces' },
      { to: '/admin/fairs', label: 'Fairs' },
    ],
  },
  {
    // Everything that happens, across every account — the same lists the person
    // and institution pages show, unfiltered.
    label: 'Activity',
    pages: [
      { to: '/admin/posts', label: 'Posts' },
      { to: '/admin/messages', label: 'Messages' },
      { to: '/admin/applications', label: 'Applications' },
      { to: '/admin/documents', label: 'Documents' },
      { to: '/admin/meetings', label: 'Meetings' },
    ],
  },
  { label: 'Analytics', pages: [{ to: '/admin/analytics', label: 'Analytics' }] },
];

/** A detail page belongs to its list: /admin/people/123 is under People. */
const isPageActive = (to, pathname) =>
  pathname === to || (to !== '/admin' && pathname.startsWith(`${to}/`));

const TITLES = {
  '/admin': 'Overview',
  '/admin/verification': 'Verification queue',
  '/admin/moderation': 'Reports',
  '/admin/people': 'People',
  '/admin/institutions': 'Institutions',
  '/admin/spaces': 'Live Spaces',
  '/admin/fairs': 'Fairs and exhibitors',
  '/admin/analytics': 'Platform analytics',
  '/admin/posts': 'Posts and comments',
  '/admin/messages': 'Messages',
  '/admin/applications': 'Applications',
  '/admin/documents': 'Student documents',
  '/admin/meetings': 'Meetings',
};

/** Detail pages carry an id, so they are titled by prefix. */
const titleFor = (pathname) => {
  if (TITLES[pathname]) return TITLES[pathname];
  if (pathname.startsWith('/admin/people/')) return 'Account';
  if (pathname.startsWith('/admin/institutions/')) return 'Institution';
  return 'Eduxfair admin';
};

/**
 * Where "up" is from a page, when there is no earlier page to go back to: a
 * person goes up to People, an institution to Institutions, and every other
 * page to the Overview.
 */
const parentOf = (pathname) => {
  if (pathname.startsWith('/admin/people/')) return '/admin/people';
  if (pathname.startsWith('/admin/institutions/')) return '/admin/institutions';
  return '/admin';
};

/**
 * Whether this tab has an earlier page *in this console* to return to.
 *
 * React Router numbers its history entries in `history.state.idx`, starting at
 * 0 for the first page of the session; a redirect replaces rather than adds.
 * So idx > 0 means "Back" stays inside the console. Going back from idx 0
 * would leave the app entirely — to whatever site was open before it.
 */
const hasEarlierPage = () => (window.history.state?.idx ?? 0) > 0;

export default function AdminShell() {
  const { profile, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [dark, toggleTheme] = useTheme();
  const waiting = useWaitingCount(pathname);

  const section = NAV.find((s) => s.pages.some((p) => isPageActive(p.to, pathname))) ?? NAV[0];
  const isOverview = pathname === '/admin';

  // Back to where you came from — a report, a conversation, a list — rather
  // than to a fixed parent. Up a level only when there is nowhere to go back
  // to: a bookmark, a pasted link, or the first page after signing in.
  function goBack() {
    if (hasEarlierPage()) navigate(-1);
    else navigate(parentOf(pathname));
  }

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden scrollbar-thin bg-panel">
      <div className="min-h-full w-full p-4 sm:p-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line/70 pb-4 sm:pb-6">
          <Link
            to="/admin"
            className="flex items-center gap-2 rounded-full border border-line/70 bg-field py-1.5 pl-1.5 pr-3.5 shadow-sm"
          >
            <img src="/logo.png" alt="" className="size-7 rounded-full bg-white object-contain p-0.5" />
            <span className="text-sm font-bold tracking-tight">Eduxfair</span>
          </Link>

          <nav
            aria-label="Sections"
            className="order-last flex w-full items-center overflow-x-auto scrollbar-none rounded-full border border-line/60 bg-surface-variant p-1 text-xs font-medium sm:text-sm lg:order-none lg:w-auto"
          >
            {NAV.map((item) => (
              <Link
                key={item.label}
                to={item.pages[0].to}
                aria-current={item === section ? 'true' : undefined}
                className={`flex-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-center sm:px-4 transition-colors duration-200 ${
                  item === section
                    ? 'bg-surface font-semibold text-ink shadow-sm'
                    : 'text-subtle hover:text-ink'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-0.5 sm:gap-1.5">
            <AccountSearch />
            <GlassIconButton
              icon={dark ? Sun : Moon}
              label={dark ? 'Use light mode' : 'Use dark mode'}
              onClick={toggleTheme}
            />
            <GlassIconButton icon={LogOut} label="Sign out" onClick={signOut} />
            <Link to={`/admin/people/${profile?.id}`} aria-label="Your account">
              <AvatarRing name={profile?.full_name} src={profile?.avatar_url} size={34} title={profile?.full_name} />
            </Link>
            <Link
              to="/admin/verification"
              className="ml-1 inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand px-3 text-xs sm:px-4 font-medium text-white shadow-md shadow-indigo-500/25 transition-[background-color,transform] hover:bg-brand-strong active:scale-95 sm:text-sm"
            >
              <ShieldCheck size={14} strokeWidth={2.5} />
              <span className="max-sm:sr-only">Review queue</span>
              {waiting > 0 && <span className="tabular-nums">({waiting})</span>}
            </Link>
          </div>
        </header>

        <main className="mt-4 sm:mt-6">
          <div className={isOverview ? 'sr-only' : 'mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center'}>
            <div className="flex items-center gap-1.5">
              {!isOverview && <GlassIconButton icon={ArrowLeft} label="Back" onClick={goBack} className="-ml-2" />}
              <h1 className="text-lg font-bold tracking-tight">{titleFor(pathname)}</h1>
            </div>
            {section.pages.length > 1 && (
              <nav aria-label={section.label} className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {section.pages.map((page) => {
                  const active = isPageActive(page.to, pathname);
                  return (
                    <Link key={page.to} to={page.to} aria-current={active ? 'page' : undefined} className={pillClass(active)}>
                      {page.label}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div key={pathname} className="animate-enter">
            <ErrorBoundary><Outlet /></ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}

/** Verification requests waiting, refreshed as you move around the console. */
function useWaitingCount(pathname) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    supabase
      .from('verifications')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
      .then((result) => { if (active && !result.error) setCount(result.count ?? 0); });
    return () => { active = false; };
  }, [pathname]);
  return count;
}

/** Finds an account from anywhere: opens People with the search filled in. */
function AccountSearch() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');

  if (!open) return <GlassIconButton icon={Search} label="Search accounts" onClick={() => setOpen(true)} />;

  const close = () => { setOpen(false); setTerm(''); };
  return (
    <form
      className="relative flex items-center"
      onSubmit={(event) => {
        event.preventDefault();
        if (term.trim()) navigate(`/admin/people?q=${encodeURIComponent(term.trim())}`);
        close();
      }}
    >
      <Search size={14} className="pointer-events-none absolute left-2.5 text-subtle" />
      <input
        autoFocus
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && close()}
        placeholder="Search accounts…"
        aria-label="Search accounts"
        className="h-8 w-44 rounded-full border border-line bg-field pl-8 pr-7 text-xs outline-none focus:ring-2 focus:ring-brand sm:w-52"
      />
      <button type="button" onClick={close} aria-label="Close search" className="absolute right-2 cursor-pointer text-subtle hover:text-ink">
        <X size={14} />
      </button>
    </form>
  );
}
