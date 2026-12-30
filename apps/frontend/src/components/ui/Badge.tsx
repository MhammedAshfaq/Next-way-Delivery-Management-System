import type { ReactNode } from 'react';

export type BadgeTone = 'success' | 'neutral' | 'danger';

const TONES: Record<BadgeTone, string> = {
  success: 'border-success bg-success-soft text-success',
  neutral: 'border-field bg-canvas text-muted',
  danger: 'border-danger bg-danger-soft text-danger',
};

/** A short state in a rounded, colored box. The text carries the meaning, not only the color. */
export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
