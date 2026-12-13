import { IconTile } from './SurfaceCard';

/** Small quiet group label, e.g. above a card of settings. */
export function Eyebrow({ className = '', children }) {
  return (
    <div className={`text-[11px] font-medium text-subtle ${className}`}>{children}</div>
  );
}

export function SectionHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-lg font-bold tracking-tight text-ink">{title}</h2>
        {subtitle && <p className="text-xs text-muted mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** Heading for a card: tinted icon tile, title and subtitle (client wizard sections). */
export function CardHeader({ icon, title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-center gap-2.5 ${className}`}>
      <IconTile icon={icon} size={28} radius={8} iconSize={15} accent />
      <div className="flex-1 min-w-[200px]">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** Row above a list: a short summary on the left, search and actions on the right. */
export function Toolbar({ summary, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
      <p className="text-xs text-muted">{summary}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
