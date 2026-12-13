import { ChevronDown, Search } from 'lucide-react';

// Pale fill with a hairline border and an indigo ring on focus
const CONTROL =
  'w-full bg-field border border-line px-3 text-xs text-ink placeholder:text-subtle outline-none transition-shadow focus:ring-2 focus:ring-brand';

/** A label above its control, with an optional hint underneath. */
export function Field({ label, hint, className = '', children }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-subtle">{hint}</span>}
    </label>
  );
}

export function Input({ className = '', ...props }) {
  return <input {...props} className={`${CONTROL} h-9 rounded-lg ${className}`} />;
}

export function Textarea({ className = '', ...props }) {
  return <textarea {...props} className={`${CONTROL} py-2 rounded-lg resize-none ${className}`} />;
}

export function Select({ className = '', children, ...props }) {
  return (
    <div className="relative">
      <select {...props} className={`${CONTROL} h-9 pr-9 rounded-lg appearance-none cursor-pointer ${className}`}>
        {children}
      </select>
      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
    </div>
  );
}

/** Pill search box whose icon lights up while focused. */
export function SearchField({ value, onChange, placeholder, className = '' }) {
  return (
    <div className={`group relative w-full sm:w-60 ${className}`}>
      <Search
        size={14}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle pointer-events-none transition-colors group-focus-within:text-accent"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${CONTROL} h-8 pl-8 rounded-full`}
      />
    </div>
  );
}
