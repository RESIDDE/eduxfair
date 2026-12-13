import { LoaderCircle } from 'lucide-react';

const VARIANTS = {
  // The one call to action on a screen.
  primary: 'bg-brand text-on-accent shadow-md shadow-indigo-500/25 hover:bg-brand-strong',
  glass: 'bg-surface-variant text-ink hover:bg-line',
  outline: 'border border-line bg-surface text-ink hover:bg-field',
  danger: 'bg-rose-600 text-white shadow-sm hover:bg-rose-700',
  ghost: 'text-muted hover:text-ink hover:bg-surface-variant',
  dangerGhost: 'text-error hover:bg-error-bg',
};

const SIZES = {
  sm: 'h-8 pointer-coarse:h-10 px-3 text-xs gap-1.5',
  md: 'h-9 pointer-coarse:h-11 px-4 text-xs sm:text-sm gap-1.5',
};

export function Button({ variant = 'primary', size = 'md', icon: Icon, loading = false, className = '', children, ...props }) {
  const iconSize = size === 'sm' ? 13 : 14;
  return (
    <button
      type="button"
      {...props}
      disabled={loading || props.disabled}
      className={`relative inline-flex items-center justify-center rounded-full font-medium whitespace-nowrap cursor-pointer transition-[background-color,color,transform] duration-150 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none disabled:active:scale-100 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    >
      {loading ? (
        <LoaderCircle size={iconSize} strokeWidth={2.4} className="animate-spin" />
      ) : (
        Icon && <Icon size={iconSize} strokeWidth={2.2} />
      )}
      {children}
    </button>
  );
}

/** Quiet circle holding an icon, with an optional count badge. */
export function GlassIconButton({ icon: Icon, label, badge, size = 32, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={`relative grid place-items-center shrink-0 pointer-coarse:min-h-9 pointer-coarse:min-w-9 rounded-full text-subtle cursor-pointer transition-colors hover:bg-surface-variant hover:text-ink ${className}`}
      style={{ width: size, height: size }}
    >
      <Icon size={Math.round(size * 0.46)} strokeWidth={2} />
      {badge > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-rose-600 text-white text-[10px] font-bold">
          {badge}
        </span>
      )}
    </button>
  );
}
