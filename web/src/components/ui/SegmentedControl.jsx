import { useSlidingIndicator } from './hooks';

/**
 * Track of options with a white capsule that slides under the selected one. Options: { value, label, count? }.
 */
export function SegmentedControl({ options, value, onChange, className = '' }) {
  const { register, box } = useSlidingIndicator(value);

  return (
    <div className={`relative w-fit max-w-full min-w-0 rounded-full border border-line/60 bg-surface-variant p-1 ${className}`}>
      <div role="tablist" className="relative flex overflow-x-auto scrollbar-none rounded-full">
        {box && (
          <span
            aria-hidden
            className="absolute top-0 rounded-full bg-surface shadow-sm transition-[left,width] duration-300 ease-out-cubic"
            style={{ left: box.left, width: box.width, height: box.height }}
          />
        )}
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              ref={register(option.value)}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(option.value)}
              className={`relative shrink-0 h-7 pointer-coarse:h-9 px-3.5 rounded-full text-xs whitespace-nowrap cursor-pointer transition-colors ${
                selected ? 'font-semibold text-ink' : 'font-medium text-subtle hover:text-ink'
              }`}
            >
              {option.label}
              {option.count != null && <span className="tabular-nums"> ({option.count})</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
