import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck, ShieldX, UserCog, Users } from 'lucide-react';
import {
  Alert, Button, CardAction, CardGrid, Dialog, EmptyState, Field, Input, Loading,
  SearchField, SegmentedControl, Select, Textarea,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useQuery } from '../../lib/hooks';
import { describeError, supabase } from '../../lib/supabase';
import { PersonCard, passportProgress } from './PersonCard';

/** Mirrors the `user_role` enum. */
const ROLES = {
  student: 'Student',
  institution_member: 'Institution staff',
  educator: 'Educator',
  admin: 'Admin',
};

/** Mirrors `restriction_kind`. */
const RESTRICTIONS = {
  read_only: 'Read only — can browse, cannot post or message',
  suspended: 'Suspended — cannot use the platform',
};

/**
 * Every account, and the two things only an admin can do to one: change what
 * they are, and stop them using the platform.
 *
 * Reads `admin_people`, which is the only place the sign-in address is
 * available — `profiles` does not carry it, and two people with the same name
 * are otherwise indistinguishable. The view gates on `is_admin()` and returns
 * nothing to anyone else.
 *
 * Both actions go through ordinary policies rather than an RPC:
 * `profiles_update_admin` for the role, `restrictions_all_admin` for a
 * restriction. `guard_profile_role_change()` already exempts an admin, which is
 * what makes the role dropdown work at all — it is the same trigger that stops
 * a student promoting themselves.
 */
export default function AdminPeoplePage() {
  const { profile } = useAuth();
  const [roleFilter, setRoleFilter] = useState('all');
  // In the URL, so the header and the overview can open this page searching.
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const setSearch = (q) => setParams(q ? { q } : {}, { replace: true });
  const [editing, setEditing] = useState(null);
  const [restricting, setRestricting] = useState(null);
  const [actionError, setActionError] = useState(null);

  const { data, loading, error, reload } = useQuery(
    async (client) => {
      let query = client
        .from('admin_people')
        .select('*')
        .order('created_at', { ascending: false });
      if (roleFilter !== 'all') query = query.eq('role', roleFilter);
      const { data: rows, error: rowsError } = await query.limit(500);
      if (rowsError) return { data: null, error: rowsError };
      return { data: { rows, progress: await passportProgress(client, rows) }, error: null };
    },
    [roleFilter],
  );

  async function lift(person) {
    setActionError(null);
    const { error: writeError } = await supabase
      .from('account_restrictions')
      .update({ lifted_at: new Date().toISOString() })
      .eq('profile_id', person.id)
      .is('lifted_at', null);
    if (writeError) setActionError(describeError(writeError));
    await reload();
  }

  if (loading && !data) return <Loading label="Loading accounts" />;
  if (error) return <Alert tone="error">{error}</Alert>;

  const term = search.trim().toLowerCase();
  const people = (data?.rows ?? []).filter((p) => {
    if (!term) return true;
    return [p.full_name, p.email, p.handle, p.institution_name]
      .some((v) => (v ?? '').toLowerCase().includes(term));
  });

  return (
    <div className="flex flex-col gap-5 pb-4">
      {actionError && <Alert tone="error">{actionError}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            { value: 'all', label: 'Everyone' },
            { value: 'student', label: 'Students' },
            { value: 'institution_member', label: 'Staff' },
            { value: 'educator', label: 'Educators' },
            { value: 'admin', label: 'Admins' },
          ]}
        />
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Name, email, handle or institution"
        />
      </div>

      <span className="text-xs text-subtle">
        {people.length} account{people.length === 1 ? '' : 's'}
      </span>

      {people.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Nobody here"
          subtitle={term ? 'Try a different search.' : 'No accounts with that role yet.'}
        />
      ) : (
        <CardGrid>
          {people.map((person) => (
            <PersonCard
              key={person.id}
              person={person}
              completeness={data.progress[person.id]}
              isSelf={person.id === profile?.id}
              lastSeen
              actions={
                <>
                  <CardAction
                    icon={UserCog}
                    label={`Change role of ${person.full_name || person.email}`}
                    onClick={() => setEditing(person)}
                  />
                  {person.is_restricted ? (
                    <CardAction
                      icon={ShieldCheck}
                      label={`Lift restriction on ${person.full_name || person.email}`}
                      onClick={() => lift(person)}
                    />
                  ) : (
                    <CardAction
                      danger
                      icon={ShieldX}
                      label={`Restrict ${person.full_name || person.email}`}
                      onClick={() => setRestricting(person)}
                    />
                  )}
                </>
              }
            />
          ))}
        </CardGrid>
      )}

      {editing && (
        <RoleDialog
          person={editing}
          isSelf={editing.id === profile?.id}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await reload(); }}
        />
      )}

      {restricting && (
        <RestrictDialog
          person={restricting}
          createdBy={profile?.id}
          onClose={() => setRestricting(null)}
          onSaved={async () => { setRestricting(null); await reload(); }}
        />
      )}
    </div>
  );
}

function RoleDialog({ person, isSelf, onClose, onSaved }) {
  const [role, setRole] = useState(person.role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { error: writeError } = await supabase
      .from('profiles').update({ role }).eq('id', person.id);
    setBusy(false);
    if (writeError) setError(describeError(writeError));
    else await onSaved();
  }

  return (
    <Dialog
      as="form"
      title="Change what this account is"
      eyebrow={person.email}
      onClose={onClose}
      onSubmit={submit}
      width="max-w-[480px]"
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy} disabled={role === person.role}>
            Save
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Role">
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            {Object.entries(ROLES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>

        {/* Not a warning about permissions — a warning about the door closing
            behind you. Only an admin can grant admin, so the last one to
            demote themselves cannot undo it from this console. */}
        {isSelf && role !== 'admin' && (
          <Alert tone="error">
            This is your own account. Taking admin off it signs you out of this
            console, and only another admin can put it back.
          </Alert>
        )}

        {role === 'admin' && person.role !== 'admin' && (
          <p className="text-xs leading-relaxed text-muted">
            An admin can read every student passport, resolve any verification,
            restrict any account and moderate anything on the platform.
          </p>
        )}

        {role === 'institution_member' && !person.institution_id && (
          <p className="text-xs leading-relaxed text-subtle">
            They have no institution yet, so they will be asked to create one on
            their next sign-in.
          </p>
        )}

        {role === 'educator' && (
          <p className="text-xs leading-relaxed text-warning">
            Educator has no console of its own yet. They will be routed to the
            institution shell and asked to create an institution, which is
            probably not what you want.
          </p>
        )}

        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Dialog>
  );
}

function RestrictDialog({ person, createdBy, onClose, onSaved }) {
  const [kind, setKind] = useState('read_only');
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (!reason.trim()) {
      setError('Say why, so the person knows.');
      return;
    }
    setBusy(true);
    setError(null);

    const until = days
      ? new Date(Date.now() + Number(days) * 86400000).toISOString()
      : null;

    const { error: writeError } = await supabase
      .from('account_restrictions')
      .insert({
        profile_id: person.id,
        kind,
        reason: reason.trim(),
        until,
        created_by: createdBy,
      });

    setBusy(false);
    if (writeError) setError(describeError(writeError));
    else await onSaved();
  }

  return (
    <Dialog
      as="form"
      title="Restrict this account"
      eyebrow={person.full_name || person.email}
      onClose={onClose}
      onSubmit={submit}
      width="max-w-[480px]"
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button variant="danger" type="submit" loading={busy}>Restrict</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="What kind">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(RESTRICTIONS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>

        <Field
          label="Why"
          hint="The person can read this. Write it for them, not for the log."
        >
          <Textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            required
          />
        </Field>

        <Field
          label="For how many days"
          hint="Leave blank for no end date. A restriction with an end lifts itself."
        >
          <Input
            type="number"
            min={1}
            max={3650}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            placeholder="blank = indefinite"
          />
        </Field>

        <p className="text-xs leading-relaxed text-subtle">
          This applies in the feed and in live Spaces: a restricted account cannot
          join one.
        </p>

        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Dialog>
  );
}
