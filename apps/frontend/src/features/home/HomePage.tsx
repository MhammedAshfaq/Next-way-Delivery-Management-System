import { DeliveryRoute } from '../../components/brand/DeliveryRoute';
import { PageHeading } from '../../components/ui/PageHeading';

/** Landing page after sign-in. Delivery screens replace this content as they are built. */
export function HomePage() {
  return (
    <div className="grid max-w-300 items-center gap-10 motion-safe:animate-enter lg:grid-cols-2">
      <PageHeading
        title="You’re signed in"
        description="Consignment, collection, and delivery screens will appear here as they are released."
      />
      <div className="rounded-2xl bg-frame p-6">
        <DeliveryRoute className="w-full" />
      </div>
    </div>
  );
}
