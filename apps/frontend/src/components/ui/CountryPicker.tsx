import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { COUNTRIES, type Country } from '../../config/countries';
import { Icon } from './Icon';

/** Pixels for the list, and on phones the bottom menu. With less, it opens above the button. */
const SPACE_NEEDED = 420;

interface CountryPickerProps {
  /** Links a `<label>` to the button. */
  id?: string;
  /** Read by screen readers, such as "Country code". */
  label: string;
  value: Country;
  onChange: (country: Country) => void;
  /** Extra classes for the button. The list is as wide as the nearest `relative` parent. */
  className: string;
  /** What the closed picker shows after the flag. */
  children: ReactNode;
}

/**
 * A list of countries with their flags, which a browser's own list cannot show. It follows the same
 * keys: arrows, Home, End, the first letter, Enter or Space to choose, and Escape to close.
 */
export function CountryPicker({
  id,
  label,
  value,
  onChange,
  className,
  children,
}: CountryPickerProps) {
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [opensUp, setOpensUp] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const optionId = (index: number) => `${listId}-${index}`;

  // On a small screen, the page scrolls until the whole list can be seen.
  useEffect(() => {
    if (isOpen) {
      list.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen]);

  function open(): void {
    if (button.current) {
      const { top, bottom } = button.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - bottom;
      setOpensUp(spaceBelow < SPACE_NEEDED && top > spaceBelow);
    }
    setActive(COUNTRIES.indexOf(value));
    setIsOpen(true);
  }

  function choose(country: Country | undefined): void {
    if (country) {
      onChange(country);
    }
    setIsOpen(false);
    // Safari does not focus a clicked button by itself.
    button.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent): void {
    const { key } = event;
    if (!isOpen) {
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault();
        open();
      }
      return;
    }
    const last = COUNTRIES.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    };
    const next = moves[key] ?? findByLetter(key, active);
    if (next !== undefined) {
      event.preventDefault();
      setActive(next);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      choose(COUNTRIES[active]);
    } else if (key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
    }
  }

  return (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-label={`${label}: ${value.name} ${value.phoneCode}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={isOpen ? optionId(active) : undefined}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        onKeyDown={handleKeyDown}
        onBlur={() => setIsOpen(false)}
        className={`flex items-center gap-2 text-base text-body ${className}`}
      >
        <Flag country={value} />
        {children}
        <Icon name="chevronDown" className="size-4! text-muted" />
      </button>
      {isOpen && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          // Keeps the focus on the button, which would otherwise close the list before the click.
          onMouseDown={(event) => event.preventDefault()}
          className={`absolute left-0 z-10 w-full scroll-mt-20 scroll-mb-24 rounded-lg border border-line bg-surface py-1.5 shadow-lg md:scroll-mb-6 ${
            opensUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          {COUNTRIES.map((country, index) => (
            <li
              key={country.code}
              id={optionId(index)}
              role="option"
              aria-selected={country === value}
              // Not onMouseEnter: a list that opens under a resting mouse would take its highlight.
              onMouseMove={() => setActive(index)}
              onClick={() => choose(country)}
              className={`flex min-h-11 cursor-pointer items-center gap-3 px-3.5 text-sm ${
                index === active ? 'bg-canvas text-ink' : 'text-body'
              } ${country === value ? 'font-semibold' : ''}`}
            >
              <Flag country={country} />
              <span className="min-w-0 flex-1 truncate">{country.name}</span>
              <span className="text-muted">{country.phoneCode}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Decorative, because the name or the code is always beside it. */
function Flag({ country }: { country: Country }) {
  return (
    <img
      src={country.flag}
      alt=""
      className="h-4.5 w-6 shrink-0 rounded-xs object-cover ring-1 ring-line"
    />
  );
}

/** The next country that starts with the letter, going round to the top. */
function findByLetter(key: string, active: number): number | undefined {
  if (!/^[a-z]$/i.test(key)) {
    return undefined;
  }
  const matches = COUNTRIES.flatMap(({ name }, index) =>
    name.toLowerCase().startsWith(key.toLowerCase()) ? [index] : [],
  );
  return matches.find((index) => index > active) ?? matches[0];
}
