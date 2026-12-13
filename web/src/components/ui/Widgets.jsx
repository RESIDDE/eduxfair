import { useId } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Lightbulb } from 'lucide-react';
import { Avatar } from './Avatar';
import { SurfaceCard } from './SurfaceCard';
import { formatCount } from '../../lib/format';

/** Pastel fills for data, in the order they should be used. */
export const FILLS = [
  'bg-gradient-to-r from-[#FEE2E2] to-[#FFEDD5] border border-orange-200/60 dark:from-amber-950/60 dark:to-orange-950/60 dark:border-orange-800/40',
  'bg-gradient-to-r from-[#CFFAFE] to-[#CCFBF1] border border-teal-200/60 dark:from-teal-950/60 dark:to-cyan-950/60 dark:border-teal-800/40',
  'bg-[#EDE9FE] border border-purple-200/60 dark:bg-purple-950/60 dark:border-purple-800/40',
  'bg-gradient-to-r from-[#FEF9C3] to-[#DCFCE7] border border-lime-200/60 dark:from-lime-950/60 dark:to-green-950/60 dark:border-green-800/40',
];
const DROP_LINES = ['border-orange-400/80', 'border-teal-400/80', 'border-purple-400/80', 'border-lime-500/80'];

/** Sidebar card: a title, an optional way in, and its content. */
export function Widget({ title, to, children }) {
  return (
    <SurfaceCard className="p-4 transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between pb-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {to && (
          <Link to={to} aria-label={`Open ${title}`} className="rounded-full p-1 text-subtle hover:text-ink">
            <ChevronRight size={16} />
          </Link>
        )}
      </div>
      {children}
    </SurfaceCard>
  );
}

/** Two parts of a whole: settled in green, the rest hatched, a marker between. */
export function DualBar({ done, doneLabel, open, openLabel }) {
  const total = done + open;
  const share = total > 0 ? (done / total) * 100 : 0;
  return (
    <>
      <div className="relative mt-1">
        <div className="flex h-8 w-full overflow-hidden rounded-xl border border-line">
          <div
            style={{ width: `${share}%` }}
            className="h-full bg-gradient-to-r from-[#FEF9C3] via-[#DCFCE7] to-[#A7F3D0] transition-[width] duration-500 dark:from-[#365314]/80 dark:via-[#14532D]/80 dark:to-[#065F46]/80"
          />
          <div className="hatched h-full flex-1" />
        </div>
        {total > 0 && (
          <div
            aria-hidden
            style={{ left: `${share}%` }}
            className="absolute -top-1.5 size-0 -translate-x-1/2 border-x-4 border-t-[5px] border-x-transparent border-t-emerald-600 dark:border-t-emerald-400"
          />
        )}
      </div>
      <div className="mt-3 flex items-start justify-between">
        <Figure value={done} label={doneLabel} />
        <div className="text-right"><Figure value={open} label={openLabel} /></div>
      </div>
    </>
  );
}

function Figure({ value, label }) {
  return (
    <div>
      <span className="text-xl font-bold leading-none tabular-nums">{formatCount(value)}</span>
      <p className="mt-1 text-[11px] text-subtle">{label}</p>
    </div>
  );
}

/** A whole split into up to four parts, each dropping a dotted line to its count. */
export function SplitBar({ parts }) {
  const shown = parts.filter((p) => p.value > 0);
  return (
    <>
      <div className="flex h-8 w-full items-center gap-1.5">
        {shown.length === 0 && <div className="hatched h-full w-full rounded-xl" />}
        {parts.map((part, i) => part.value > 0 && (
          <div
            key={part.label}
            title={`${part.label}: ${part.value}`}
            // Grows by value; the floor keeps a tiny share visible.
            style={{ flexGrow: part.value, flexBasis: 0 }}
            className={`h-full min-w-3 rounded-xl ${FILLS[i]}`}
          />
        ))}
      </div>
      <div className="mt-2 grid gap-2 pt-2" style={{ gridTemplateColumns: `repeat(${parts.length}, minmax(0, 1fr))` }}>
        {parts.map((part, i) => (
          <div key={part.label} className="flex flex-col pl-1">
            <div className={`mb-1 h-3 w-px border-l border-dotted ${DROP_LINES[i]}`} />
            <span className="text-base font-bold leading-none tabular-nums">{formatCount(part.value)}</span>
            <p className="mt-0.5 truncate text-[11px] text-subtle">{part.label}</p>
          </div>
        ))}
      </div>
    </>
  );
}

/** A line worth noticing, or a note on how to read what is next to it. */
export function Insight({ className = '', children }) {
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border border-line/80 bg-field p-3 ${className}`}>
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
        <Lightbulb size={13} />
      </span>
      <p className="text-xs leading-snug text-muted">{children}</p>
    </div>
  );
}

/** Pills that pick one of several. Options: { value, label, count? }. */
export function FilterPills({ options, value, onChange }) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={pillClass(option.value === value)}
        >
          {option.label}
          {option.count != null && <span className="tabular-nums"> ({option.count})</span>}
        </button>
      ))}
    </div>
  );
}

export const pillClass = (active) =>
  `shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
    active
      ? 'border-slate-300 bg-surface-variant text-ink shadow-sm dark:border-slate-600'
      : 'border-transparent text-subtle hover:text-ink'
  }`;

const RINGS = {
  indigo: ['#818CF8', '#EC4899'],
  sky: ['#38BDF8', '#6366F1'],
  green: ['#34D399', '#059669'],
  amber: ['#FBBF24', '#EA580C'],
  red: ['#FB7185', '#E11D48'],
};

/** An avatar inside a progress arc. `progress` is 0-100; `title` says what it measures. */
export function AvatarRing({ name, src, progress = 100, tone = 'indigo', size = 54, title }) {
  const id = `ring${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const stroke = 2.5;
  const r = (size - stroke * 2) / 2;
  const [from, to] = RINGS[tone];
  return (
    <div title={title} className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg aria-hidden width={size} height={size} className="absolute inset-0 -rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-surface-variant" />
        {progress > 0 && (
          <circle
            cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke}
            strokeLinecap="round" pathLength={100} strokeDasharray={`${progress} 100`}
          />
        )}
      </svg>
      <Avatar name={name} src={src} size={size - stroke * 5} />
    </div>
  );
}

/**
 * The console's card for a person or an institution: ringed avatar, name, one
 * line of context, then two or three facts. The whole card opens `to`; `actions`
 * sit above that link. Facts: [label, value, fullValue?].
 */
export function EntityCard({ to, name, src, sub, ring, badges, facts, actions }) {
  return (
    <div className="group relative flex flex-col justify-between rounded-2xl border border-line bg-surface p-3.5 shadow-sm transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-xl hover:shadow-indigo-500/10">
      {actions && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex justify-between *:pointer-events-auto">
          {actions}
        </div>
      )}
      <div className="flex flex-col items-center pt-1 text-center">
        <AvatarRing name={name} src={src} {...ring} />
        <h3 className="mt-2 max-w-full text-xs font-semibold leading-tight sm:text-sm">
          {/* Stretched over the card, so the target is the card, not the word. */}
          <Link to={to} className="line-clamp-2 break-words after:absolute after:inset-0 after:rounded-2xl">{name}</Link>
        </h3>
        <p className="mt-0.5 max-w-full truncate text-[11px] leading-tight text-subtle" title={typeof sub === 'string' ? sub : undefined}>
          {sub}
        </p>
        {badges && <div className="mt-1.5 flex flex-wrap justify-center gap-1 empty:hidden">{badges}</div>}
      </div>
      <dl className="mt-3.5 grid auto-cols-fr grid-flow-col items-start gap-1 border-t border-line/70 pt-2.5 text-center">
        {facts.map(([label, value, full]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[10px] font-medium text-subtle">{label}</dt>
            <dd className="mt-1 truncate text-[11px] font-semibold" title={full ?? String(value)}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The grid those cards sit in: as many columns as the screen has room for. */
export function CardGrid({ children }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] sm:gap-3.5">{children}</div>
  );
}

/** Round icon button for a card's corner. */
export function CardAction({ icon: Icon, label, danger = false, ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className={`grid size-7 pointer-coarse:size-9 cursor-pointer place-items-center rounded-full bg-surface-variant transition-colors ${
        danger ? 'text-subtle hover:bg-error-bg hover:text-error' : 'text-subtle hover:bg-line hover:text-ink'
      }`}
    >
      <Icon size={13} />
    </button>
  );
}
