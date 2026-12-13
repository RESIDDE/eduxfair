import { LoaderCircle } from 'lucide-react';
import { IconTile, SurfaceCard } from './SurfaceCard';

/** Card with a tinted icon, a title, a line of help and an optional action. */
export function EmptyState({ icon, title, subtitle, action, className = '' }) {
  return (
    <SurfaceCard className={`flex flex-col items-center px-6 pt-7 pb-6 text-center ${className}`}>
      <IconTile icon={icon} size={44} iconSize={20} radius={12} accent />
      <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
      {subtitle && <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">{subtitle}</p>}
      {action && <div className="mt-5">{action}</div>}
    </SurfaceCard>
  );
}

export function Loading({ label }) {
  return (
    <div role="status" className="flex-1 flex flex-col items-center justify-center gap-3 p-8">
      <LoaderCircle size={24} strokeWidth={2.4} className="text-accent animate-spin" />
      <span className="text-xs font-medium text-muted">{label}</span>
    </div>
  );
}
