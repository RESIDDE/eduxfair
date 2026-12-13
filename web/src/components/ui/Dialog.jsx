import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { GlassIconButton } from './Button';

/**
 * Centred dialog on a blurred scrim. Rendered into <body> so no transformed
 * or blurred ancestor can trap it. Pass `as="form"` and `onSubmit` for forms.
 */
export function Dialog({ title, eyebrow, onClose, footer, as: Tag = 'div', width = 'max-w-[560px]', children, ...props }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-3 sm:p-6 bg-slate-900/40 backdrop-blur-sm animate-fade"
      onClick={onClose}
    >
      <Tag
        {...props}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${width} max-h-full overflow-y-auto scrollbar-thin flex flex-col gap-5 p-4 sm:p-6 rounded-dialog border border-line bg-surface shadow-float animate-enter`}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-line">
          <div className="min-w-0">
            {eyebrow && (
              <div className="text-[11px] font-medium text-subtle mb-0.5">{eyebrow}</div>
            )}
            <h3 className="text-base font-bold text-ink">{title}</h3>
          </div>
          <GlassIconButton icon={X} label="Close" size={28} onClick={onClose} />
        </div>
        {children}
        {footer && <div className="flex flex-wrap justify-end gap-2 pt-1">{footer}</div>}
      </Tag>
    </div>,
    document.body,
  );
}
