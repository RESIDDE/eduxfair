import { Badge, EntityCard } from '../../components/ui';
import { formatDate, formatShortDate, relativeTime } from '../../lib/format';
import { countryName } from '../../lib/vocab';

const ROLE = {
  student: 'Student', institution_member: 'Staff', educator: 'Educator', admin: 'Admin',
};

/**
 * One account, from an `admin_people` row.
 *
 * The ring means something: a student's is how complete their passport is,
 * staff's is the colour of their institution's verification.
 */
export function PersonCard({ person, completeness, isSelf, actions, lastSeen = false }) {
  let ring = { tone: 'indigo' };
  if (person.is_restricted) ring = { tone: 'red', title: 'Restricted' };
  else if (person.role === 'student') {
    ring = { tone: 'sky', progress: completeness ?? 0, title: `Passport ${completeness ?? 0}% complete` };
  } else if (person.institution_id) {
    const verified = person.institution_verification_status === 'verified';
    ring = { tone: verified ? 'green' : 'amber', title: `Institution ${person.institution_verification_status}` };
  }

  return (
    <EntityCard
      to={`/admin/people/${person.id}`}
      name={person.full_name || 'Unnamed'}
      src={person.avatar_url}
      sub={person.institution_name ? `${person.member_role === 'owner' ? 'Owner' : 'Officer'}, ${person.institution_name}` : person.email}
      ring={ring}
      actions={actions}
      badges={
        <>
          {isSelf && <Badge tone="live" compact>You</Badge>}
          {person.is_restricted && (
            <span title={person.restriction_reason ?? undefined}>
              <Badge tone="error" compact>
                {person.restriction_kind === 'suspended' ? 'Suspended' : 'Read only'}
              </Badge>
            </span>
          )}
          {person.is_minor && <Badge tone="warning" compact>Minor</Badge>}
          {!person.email_confirmed && <Badge tone="warning" compact>Email unconfirmed</Badge>}
        </>
      }
      facts={[
        ['Role', ROLE[person.role] ?? person.role],
        ['From', person.country ? countryName(person.country) : '—'],
        lastSeen
          ? ['Last seen', person.last_sign_in_at ? relativeTime(person.last_sign_in_at) : 'Never']
          : ['Joined', formatShortDate(person.created_at), formatDate(person.created_at)],
      ]}
    />
  );
}

/** profile_id -> passport completeness, for the rings. Missing rows are 0%. */
export async function passportProgress(client, people) {
  const ids = people.filter((p) => p.role === 'student').map((p) => p.id);
  const progress = {};
  // In batches: the ids travel in the URL, which has a length limit.
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await client
      .from('student_passports')
      .select('profile_id, completeness')
      .in('profile_id', ids.slice(i, i + 100));
    for (const row of data ?? []) progress[row.profile_id] = row.completeness;
  }
  return progress;
}
