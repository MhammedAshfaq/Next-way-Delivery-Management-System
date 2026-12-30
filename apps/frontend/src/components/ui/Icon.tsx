const PATHS = {
  home: 'M3 9.5 10 3.5l7 6V16a1 1 0 0 1-1 1h-3.5v-5h-5v5H4a1 1 0 0 1-1-1z',
  settings:
    'M3 6h7M14 6h3M3 14h3M10 14h7M12 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  signOut: 'M8 3H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M13 6.5l3.5 3.5-3.5 3.5M16.5 10H8',
  users:
    'M7.5 3.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM2 16.5V16a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v.5M13 3.8a3 3 0 0 1 0 5.4M15.5 12.3A4 4 0 0 1 18 16v.5',
  store:
    'M3 8l1.3-4.5h11.4L17 8M3 8a2.33 2.33 0 0 0 4.67 0 2.33 2.33 0 0 0 4.66 0A2.33 2.33 0 0 0 17 8M4.5 11v5.5h11V11M8 16.5V13h4v3.5',
  bell: 'M10 3a4.5 4.5 0 0 0-4.5 4.5c0 4-1.5 5.5-2 6.5h13c-.5-1-2-2.5-2-6.5A4.5 4.5 0 0 0 10 3zM8.3 16.5a1.9 1.9 0 0 0 3.4 0',
  search: 'M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM13 13l4 4',
  edit: 'M13.5 3.5l3 3L7 16l-3.8.8L4 13zM11.5 5.5l3 3',
  delete: 'M3.5 5.5h13M8 5.5v-2h4v2M5 5.5l.8 11h8.4l.8-11M8.5 9v4.5M11.5 9v4.5',
  chevronDown: 'M5 7.5l5 5 5-5',
  back: 'M16.5 10h-13M8.5 5l-5 5 5 5',
  sidebar:
    'M4 3.5h12a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM8 3.5v13',
  sun: 'M10 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1.1 1.1M14.6 14.6l1.1 1.1M4.3 15.7l1.1-1.1M14.6 5.4l1.1-1.1',
  moon: 'M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z',
  eye: 'M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6zM10 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  eyeOff:
    'M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6zM10 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM3.5 3.5l13 13',
  // A person with a key, as passkeys are shown elsewhere.
  passkey:
    'M7.5 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM2 17v-.5a5 5 0 0 1 5-5h2M14.5 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM14.5 12.5v5M14.5 15h2',
};

export type IconName = keyof typeof PATHS;

/** Decorative: place it beside text, or in a button with an `aria-label`. It takes the text color. */
export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`size-5 shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
