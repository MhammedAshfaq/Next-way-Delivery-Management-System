import type { UserStatus } from '../api/users.api';

const STATUS: Record<UserStatus, { label: string; className: string }> = {
  ACTIVE: { label: 'Active', className: 'border-success bg-success-soft text-success' },
  INACTIVE: { label: 'Inactive', className: 'border-field bg-canvas text-muted' },
  BLOCKED: { label: 'Blocked', className: 'border-danger bg-danger-soft text-danger' },
};

export function StatusBadge({ status }: { status: UserStatus }) {
  const { label, className } = STATUS[status];
  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}
