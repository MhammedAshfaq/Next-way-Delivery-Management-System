/**
 * The NEXTWAY mark, a route turning toward its destination, with the name. For ink backgrounds.
 * A collapsed left menu shows only the mark.
 */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-on-ink">
      <svg viewBox="0 0 28 28" aria-hidden="true" className="size-7 shrink-0">
        <path
          d="M6 21V11a4 4 0 0 1 4-4h12M17 2l5 5-5 5"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-signal"
        />
        <circle cx="6" cy="22" r="3" fill="currentColor" />
      </svg>
      <span className="text-lg font-extrabold tracking-wide group-data-collapsed/sidebar:hidden">
        NEXTWAY
      </span>
    </span>
  );
}
