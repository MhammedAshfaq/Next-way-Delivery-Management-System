import { Badge } from '../../../components/ui/Badge';

export function AutoAdjustBadge({ isEnabled }: { isEnabled: boolean }) {
  return <Badge tone={isEnabled ? 'success' : 'neutral'}>{isEnabled ? 'Enabled' : 'Disabled'}</Badge>;
}
