import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from './Icon';

/** The link at the top of a details page, back to its list. */
export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
    >
      <Icon name="back" />
      {children}
    </Link>
  );
}

/** A card of labels and values. Fill it with DetailsRow. */
export function DetailsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="font-bold text-ink">{title}</h2>
      <dl className="mt-2 divide-y divide-line text-sm">{children}</dl>
    </section>
  );
}

export function DetailsRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="wrap-anywhere text-body">{children}</dd>
    </div>
  );
}
