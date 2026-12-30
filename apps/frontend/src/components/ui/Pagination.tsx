import { Button } from './Button';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  /** What is counted, in the singular, such as "user". */
  noun: string;
  onChange: (page: number) => void;
}

/** The summary under a list, always shown: the page, the count, and ways to other pages. */
export function Pagination({ page, pageSize, total, noun, onChange }: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav aria-label="Pages" className="@container">
      <div className="flex flex-wrap items-center gap-2">
        {/* Read out when a search or another page changes it. */}
        <p aria-live="polite" className="w-full text-sm text-muted @2xl:mr-auto @2xl:w-auto">
          Page {page} of {pageCount} ({total} {total === 1 ? noun : `${noun}s`})
        </p>
        <Button
          variant="secondary"
          disabled={page <= 1}
          // From an address past the end, goes to the last page that exists.
          onClick={() => onChange(Math.min(page - 1, pageCount))}
        >
          Previous
        </Button>
        {/* The numbers do not fit on a phone, where the summary still says which page this is. */}
        <ul className="hidden items-center gap-1 @lg:flex">
          {nearbyPages(page, pageCount).map((item, index) => (
            <li key={item ?? `gap-${index}`}>
              {item === null ? (
                <span className="px-1 text-muted">…</span>
              ) : (
                <button
                  type="button"
                  aria-label={`Page ${item}`}
                  aria-current={item === page ? 'page' : undefined}
                  onClick={() => item !== page && onChange(item)}
                  className={`size-11 rounded-lg text-sm font-semibold transition-colors ${
                    item === page ? 'bg-signal text-on-signal' : 'text-ink hover:bg-surface'
                  }`}
                >
                  {item}
                </button>
              )}
            </li>
          ))}
        </ul>
        <Button variant="secondary" disabled={page >= pageCount} onClick={() => onChange(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}

/** The first and last page and those beside the current one. Null marks a gap: 1 … 4 5 6 … 9. */
function nearbyPages(page: number, pageCount: number): (number | null)[] {
  const nearby = [1, page - 1, page, page + 1, pageCount].filter(
    (item) => item >= 1 && item <= pageCount,
  );
  const unique = [...new Set(nearby)].sort((a, b) => a - b);
  return unique.flatMap((item, index) =>
    index > 0 && item > (unique[index - 1] ?? 0) + 1 ? [null, item] : [item],
  );
}
