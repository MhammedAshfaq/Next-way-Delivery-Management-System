import { Link } from 'react-router';
import { Icon, type IconName } from './Icon';

const BASE = 'inline-flex size-10 items-center justify-center rounded-md transition-colors';
const TONES = {
  neutral: 'text-muted hover:bg-canvas hover:text-ink',
  danger: 'text-muted hover:bg-danger-soft hover:text-danger',
};

interface IconButtonProps {
  icon: IconName;
  /** Read by screen readers and shown on hover. Say what it acts on, such as "Delete Sara Khan". */
  label: string;
  tone?: keyof typeof TONES;
  onClick: () => void;
}

/** A button that shows only an icon, for places where the same action repeats, such as rows. */
export function IconButton({ icon, label, tone = 'neutral', onClick }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`${BASE} ${TONES[tone]}`}
    >
      <Icon name={icon} />
    </button>
  );
}

interface IconLinkProps {
  icon: IconName;
  label: string;
  to: string;
  state?: unknown;
}

/** Looks like IconButton but navigates, so it stays a real link. */
export function IconLink({ icon, label, to, state }: IconLinkProps) {
  return (
    <Link to={to} state={state} aria-label={label} title={label} className={`${BASE} ${TONES.neutral}`}>
      <Icon name={icon} />
    </Link>
  );
}
