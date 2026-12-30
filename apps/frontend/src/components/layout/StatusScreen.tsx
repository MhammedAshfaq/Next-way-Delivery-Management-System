import type { ReactNode } from 'react';
import { Logo } from '../brand/Logo';

interface StatusScreenProps {
  title: string;
  message?: string;
  /** Actions the user can take. */
  children?: ReactNode;
}

/** Full-page state for moments with no page to show: loading, offline, not found, or crashed. */
export function StatusScreen({ title, message, children }: StatusScreenProps) {
  return (
    <main className="on-ink flex min-h-dvh flex-col items-center justify-center bg-frame px-6 text-center">
      <Logo />
      <h1 className="mt-8 text-2xl font-bold text-balance text-on-ink">{title}</h1>
      {message && <p className="mt-3 max-w-md text-pretty text-on-ink-muted">{message}</p>}
      {children && <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>}
    </main>
  );
}
