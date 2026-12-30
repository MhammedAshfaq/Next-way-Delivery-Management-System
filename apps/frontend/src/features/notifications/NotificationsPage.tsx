import { Icon } from '../../components/ui/Icon';
import { PageHeading } from '../../components/ui/PageHeading';

/** Always empty for now: what creates a notification, and its API, are not decided yet. */
export function NotificationsPage() {
  return (
    <div className="motion-safe:animate-enter">
      <PageHeading title="Notifications" />
      <div className="mt-6 flex flex-col items-center rounded-lg border border-line bg-surface px-6 py-16 text-center text-muted">
        <Icon name="bell" className="size-8" />
        <p className="mt-4 font-semibold text-ink">No notifications yet</p>
        <p className="mt-1 text-pretty">New updates will appear here.</p>
      </div>
    </div>
  );
}
