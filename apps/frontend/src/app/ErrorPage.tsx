import { StatusScreen } from '../components/layout/StatusScreen';
import { Button } from '../components/ui/Button';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** Shown when a page crashes while rendering, instead of a blank screen. */
export function ErrorPage() {
  useDocumentTitle('Something went wrong');
  return (
    <StatusScreen
      title="Something went wrong"
      message="This page could not be shown. Reload it, and contact your administrator if it keeps happening."
    >
      <Button onClick={() => window.location.reload()}>Reload page</Button>
    </StatusScreen>
  );
}
