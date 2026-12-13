import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Flag, ShieldCheck, ShieldX, Users } from 'lucide-react';
import {
  Alert, Badge, CardGrid, DualBar, EmptyState, EntityCard, FilterPills, Insight,
  Loading, SplitBar, StatsStrip, Widget,
} from '../../components/ui';
import { useQuery } from '../../lib/hooks';
import { formatCount, formatDate, formatShortDate } from '../../lib/format';
import { countryName } from '../../lib/vocab';
import { PersonCard, passportProgress } from './PersonCard';

/**
 * Who is new, beside what needs an admin.
 *
 * The four queues lead the sidebar because they are nobody else's job: an
 * unverified institution and an unread report are both things only this
 * console can clear. Totals come after them.
 *
 * Counts use a head-only select so the database returns the number without
 * shipping the rows — the same approach AdminAnalyticsPage takes.
 */
export default function AdminOverviewPage() {
  const { data, loading, error } = useQuery(async (client) => {
    const head = (table, build = (q) => q) =>
      build(client.from(table).select('id', { count: 'exact', head: true }));

    const [
      pendingVerifications, openReports, unverifiedInstitutions, restricted,
      students, institutions, staff, educators, admins, programs, applications,
      liveSpaces, scheduledSpaces,
    ] = await Promise.all([
      head('verifications', (q) => q.eq('status', 'pending')),
      head('reports', (q) => q.eq('status', 'pending')),
      head('institutions', (q) => q.neq('verification_status', 'verified')),
      head('account_restrictions', (q) => q.is('lifted_at', null)),
      head('profiles', (q) => q.eq('role', 'student')),
      head('institutions'),
      head('profiles', (q) => q.eq('role', 'institution_member')),
      head('profiles', (q) => q.eq('role', 'educator')),
      head('profiles', (q) => q.eq('role', 'admin')),
      head('programs', (q) => q.eq('is_active', true)),
      head('applications'),
      head('spaces', (q) => q.eq('status', 'live')),
      head('spaces', (q) => q.eq('status', 'scheduled')),
    ]);

    const firstError = [
      pendingVerifications, openReports, unverifiedInstitutions, restricted,
      students, institutions, staff, educators, admins, programs, applications,
      liveSpaces, scheduledSpaces,
    ].find((r) => r.error);
    if (firstError) return { data: null, error: firstError.error };

    return {
      data: {
        pendingVerifications: pendingVerifications.count ?? 0,
        openReports: openReports.count ?? 0,
        unverifiedInstitutions: unverifiedInstitutions.count ?? 0,
        restricted: restricted.count ?? 0,
        students: students.count ?? 0,
        institutions: institutions.count ?? 0,
        staff: staff.count ?? 0,
        educators: educators.count ?? 0,
        admins: admins.count ?? 0,
        programs: programs.count ?? 0,
        applications: applications.count ?? 0,
        liveSpaces: liveSpaces.count ?? 0,
        scheduledSpaces: scheduledSpaces.count ?? 0,
      },
      error: null,
    };
  }, []);

  if (loading && !data) return <Loading label="Reading the platform" />;
  if (error) return <Alert tone="error">{error}</Alert>;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex min-w-0 flex-col gap-6">
        <NewestAccounts counts={data} />
        <NewestInstitutions />
      </div>

      <aside className="flex min-w-0 flex-col gap-4">
        <NeedsYou data={data} />

        <Widget title="Institution verification" to="/admin/institutions">
          <DualBar
            done={data.institutions - data.unverifiedInstitutions}
            doneLabel="Verified"
            open={data.unverifiedInstitutions}
            openLabel="Not yet verified"
          />
        </Widget>

        <Widget title="Who is on the platform" to="/admin/people">
          <SplitBar
            parts={[
              { label: 'Students', value: data.students },
              { label: 'Staff', value: data.staff },
              { label: 'Educators', value: data.educators },
              { label: 'Admins', value: data.admins },
            ]}
          />
          {data.unverifiedInstitutions > 0 && (
            <Insight className="mt-3.5">
              {data.unverifiedInstitutions === 1
                ? '1 institution is'
                : `${data.unverifiedInstitutions} institutions are`}{' '}
              not verified yet. Every Space they run gets a waiting room until
              they are.
            </Insight>
          )}
        </Widget>

        <StatsStrip
          items={[
            { label: 'Applications', value: formatCount(data.applications) },
            { label: 'Programs', value: formatCount(data.programs) },
            { label: 'Live now', value: formatCount(data.liveSpaces) },
            { label: 'Scheduled', value: formatCount(data.scheduledSpaces) },
          ]}
        />
      </aside>
    </div>
  );
}

/** The four queues, and a way to reach any one account. */
function NeedsYou({ data }) {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const queues = [
    { to: '/admin/verification', icon: ShieldCheck, label: 'Verification requests', value: data.pendingVerifications, tint: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
    { to: '/admin/moderation', icon: Flag, label: 'Open reports', value: data.openReports, tint: 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300' },
    { to: '/admin/institutions', icon: Building2, label: 'Unverified institutions', value: data.unverifiedInstitutions, tint: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300' },
    { to: '/admin/people', icon: ShieldX, label: 'Restricted accounts', value: data.restricted, tint: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  ];

  return (
    <Widget title="What needs you">
      <div className="flex flex-wrap gap-2">
        {queues.map((q) => (
          <Link
            key={q.to}
            to={q.to}
            className="inline-flex items-center gap-1.5 rounded-full border border-line/80 bg-field px-3 py-1.5 text-xs font-medium transition-[background-color,transform] hover:bg-surface-variant active:scale-95"
          >
            <span className={`grid size-4 place-items-center rounded-full ${q.tint}`}><q.icon size={10} /></span>
            {q.label}
            <span className={`font-bold tabular-nums ${q.value > 0 ? '' : 'text-subtle'}`}>{q.value}</span>
          </Link>
        ))}
      </div>
      <form
        className="relative mt-3 flex items-center"
        onSubmit={(event) => {
          event.preventDefault();
          if (term.trim()) navigate(`/admin/people?q=${encodeURIComponent(term.trim())}`);
        }}
      >
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Find an account by name or email…"
          aria-label="Find an account"
          className="w-full rounded-xl border border-line bg-field py-2.5 pl-3.5 pr-10 text-xs outline-none placeholder:text-subtle focus:ring-2 focus:ring-brand"
        />
        <button type="submit" aria-label="Search" className="absolute right-2.5 cursor-pointer rounded-md p-1 text-subtle hover:text-accent">
          <ArrowRight size={16} />
        </button>
      </form>
    </Widget>
  );
}

function NewestAccounts({ counts }) {
  const [role, setRole] = useState('all');
  const { data, loading, error } = useQuery(async (client) => {
    let query = client.from('admin_people').select('*').order('created_at', { ascending: false });
    if (role !== 'all') query = query.eq('role', role);
    const { data: people, error: peopleError } = await query.limit(12);
    if (peopleError) return { data: null, error: peopleError };
    return { data: { people, progress: await passportProgress(client, people) }, error: null };
  }, [role]);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h2 className="text-lg font-bold tracking-tight">Newest accounts</h2>
        <FilterPills
          value={role}
          onChange={setRole}
          options={[
            { value: 'all', label: 'Everyone' },
            { value: 'student', label: 'Students', count: counts.students },
            { value: 'institution_member', label: 'Staff', count: counts.staff },
            { value: 'educator', label: 'Educators', count: counts.educators },
          ]}
        />
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {loading && !data && <Loading label="Loading accounts" />}
      {data?.people.length === 0 && <EmptyState icon={Users} title="No accounts here yet" />}
      {data?.people.length > 0 && (
        <CardGrid>
          {data.people.map((person) => (
            <PersonCard key={person.id} person={person} completeness={data.progress[person.id]} />
          ))}
        </CardGrid>
      )}
    </section>
  );
}

// A brand-new institution is usually the thing an admin is about to be asked about.
function NewestInstitutions() {
  const { data: recent, error } = useQuery(
    (client) => client
      .from('institutions')
      .select('id, name, logo_url, country, kind, verification_status, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
    [],
  );

  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-lg font-bold tracking-tight">Newest institutions</h2>
      {error && <Alert tone="error">{error}</Alert>}
      {recent?.length === 0 && (
        <EmptyState
          icon={Building2}
          title="No institutions yet"
          subtitle="They appear here as they sign themselves up."
        />
      )}
      {recent?.length > 0 && (
        <CardGrid>
          {recent.map((inst) => {
            const verified = inst.verification_status === 'verified';
            return (
              <EntityCard
                key={inst.id}
                to={`/admin/institutions/${inst.id}`}
                name={inst.name}
                src={inst.logo_url}
                sub={[inst.kind?.replace(/_/g, ' '), countryName(inst.country)].filter(Boolean).join(' · ').replace(/^./, (c) => c.toUpperCase())}
                ring={{ tone: verified ? 'green' : 'amber' }}
                badges={!verified && <Badge tone="warning" compact>{inst.verification_status}</Badge>}
                facts={[
                  ['Verified', verified ? 'Yes' : 'No'],
                  ['Joined', formatShortDate(inst.created_at), formatDate(inst.created_at)],
                ]}
              />
            );
          })}
        </CardGrid>
      )}
    </section>
  );
}
