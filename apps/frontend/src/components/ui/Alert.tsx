import type { ReactNode } from 'react';

type Tone = 'error' | 'success' | 'info';

const TONES: Record<Tone, string> = {
  error: 'border-danger bg-danger-soft text-danger',
  success: 'border-success bg-success-soft text-success',
  info: 'border-info bg-info-soft text-info',
};

interface AlertProps {
  tone: Tone;
  children: ReactNode;
}

/** A message about the whole form or page. Problems with one input belong on its TextField. */
export function Alert({ tone, children }: AlertProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border px-4 py-3 text-sm font-medium motion-safe:animate-notice ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}
