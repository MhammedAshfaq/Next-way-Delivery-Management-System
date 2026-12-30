import { StatusScreen } from '../components/layout/StatusScreen';
import { ButtonLink } from '../components/ui/Button';
import { ROUTES } from '../config/routes';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <StatusScreen
      title="No page at this address"
      message="The link may be old or mistyped. Go back to the start and try from there."
    >
      <ButtonLink to={ROUTES.home}>Go to home</ButtonLink>
    </StatusScreen>
  );
}
