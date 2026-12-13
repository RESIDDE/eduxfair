import { ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { SurfaceCard } from './SurfaceCard';

/**
 * A table inside a card that scrolls sideways when it is wider than the page.
 * On a phone each row becomes a stacked card instead (`.stack-table` in
 * index.css), with every value labelled by its column.
 */
export function TableCard({ minWidth, className = '', children }) {
  const table = useRef(null);

  // Labels are copied from the header after every render, so no page has to
  // repeat its column names on each cell.
  useLayoutEffect(() => {
    const labels = [...table.current.querySelectorAll('thead th')].map((th) => th.textContent);
    for (const row of table.current.querySelectorAll('tbody tr')) {
      [...row.cells].forEach((cell, i) => {
        if (cell.colSpan === 1) cell.dataset.label = labels[i] ?? '';
      });
    }
  });

  return (
    <SurfaceCard className={`overflow-x-auto scrollbar-thin ${className}`}>
      <table ref={table} className="stack-table w-full text-left border-collapse" style={{ '--table-min': `${minWidth ?? 0}px` }}>
        {children}
      </table>
    </SurfaceCard>
  );
}

/** Header cell. With `onSort` it is clickable and shows `sorted` ('asc' | 'desc' | null). */
export function Th({ onSort, sorted, className = '', children }) {
  const SortIcon = sorted === 'asc' ? ChevronUp : sorted === 'desc' ? ChevronDown : ChevronsUpDown;
  return (
    <th
      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
      className={`bg-surface px-4 py-3 border-b border-line text-[11px] font-medium text-subtle whitespace-nowrap ${className}`}
    >
      {onSort ? (
        <button
          type="button"
          onClick={onSort}
          className={`inline-flex items-center gap-1 cursor-pointer transition-colors hover:text-ink ${
            sorted ? 'text-muted' : ''
          }`}
        >
          {children}
          <SortIcon size={13} strokeWidth={2.4} className={sorted ? '' : 'opacity-50'} />
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export function Tr({ onClick, className = '', children }) {
  return (
    <tr
      onClick={onClick}
      className={`border-b border-line/70 last:border-0 transition-colors hover:bg-field ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {children}
    </tr>
  );
}

export function Td({ className = '', children, ...props }) {
  return (
    <td {...props} className={`px-4 py-3 text-xs align-middle ${className}`}>
      {children}
    </td>
  );
}

export function EmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-xs text-muted">
        {children}
      </td>
    </tr>
  );
}
