import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

/** Long enough that a word is searched once, not letter by letter. */
const TYPING_PAUSE_MS = 300;

interface SearchFieldProps {
  /** Read by screen readers, such as "Search users". */
  label: string;
  placeholder: string;
  maxLength: number;
  /** The text being searched for now. */
  value: string;
  onSearch: (text: string) => void;
}

/** A search box that searches when the user stops typing, or at once with Enter. */
export function SearchField({ label, placeholder, maxLength, value, onSearch }: SearchFieldProps) {
  const [text, setText] = useState(value);
  const [searched, setSearched] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Follows a change made elsewhere, such as Back, without undoing what is being typed.
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== searched) {
      setSearched(value);
      setText(value);
    }
  }

  function search(nextText: string): void {
    window.clearTimeout(timer.current);
    const trimmed = nextText.trim();
    if (trimmed !== value) {
      setSearched(trimmed);
      onSearch(trimmed);
    }
  }

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        search(text);
      }}
      className="relative w-full sm:max-w-80"
    >
      <Icon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        value={text}
        onChange={(event) => {
          const nextText = event.target.value;
          setText(nextText);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => search(nextText), TYPING_PAUSE_MS);
        }}
        className="block min-h-11 w-full rounded-lg border border-field bg-surface pr-3 pl-10 text-base text-body transition-colors duration-150 placeholder:text-muted hover:border-ink sm:text-sm"
      />
    </form>
  );
}
