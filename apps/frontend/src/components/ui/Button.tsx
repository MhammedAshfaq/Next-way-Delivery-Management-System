import type { ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'onInk';

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold ' +
  'transition duration-150 motion-safe:active:scale-[0.98] ' +
  'disabled:cursor-not-allowed disabled:opacity-70';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-signal text-on-signal hover:bg-signal-strong',
  secondary: 'border border-field bg-surface text-ink hover:bg-canvas',
  onInk: 'border border-ink-line text-on-ink hover:bg-ink-raised',
};

function buttonClass(variant: Variant, className = ''): string {
  return `${BASE} ${VARIANTS[variant]} ${className}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  isLoading?: boolean;
  /** Replaces the label while loading, such as "Signing in…". */
  loadingLabel?: string;
}

export function Button({
  variant = 'primary',
  isLoading = false,
  loadingLabel,
  type = 'button',
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={buttonClass(variant, className)}
    >
      {isLoading && <Spinner />}
      {isLoading ? (loadingLabel ?? children) : children}
    </button>
  );
}

interface ButtonLinkProps extends LinkProps {
  variant?: Variant;
  className?: string;
}

/** Looks like a button but navigates, so it stays a real link. */
export function ButtonLink({ variant = 'primary', className, ...props }: ButtonLinkProps) {
  return <Link {...props} className={buttonClass(variant, className)} />;
}
