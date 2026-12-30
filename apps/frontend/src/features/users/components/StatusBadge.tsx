import { Badge, type BadgeTone } from '../../../components/ui/Badge';
import type { UserStatus } from '../api/users.api';

const STATUS: Record<UserStatus, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  INACTIVE: { label: 'Inactive', tone: 'neutral' },
  BLOCKED: { label: 'Blocked', tone: 'danger' },
};

export function StatusBadge({ status }: { status: UserStatus }) {
  const { label, tone } = STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}
