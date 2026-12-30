import { matchPath, useLocation } from 'react-router';
import { ROUTES } from '../config/routes';
import { SessionGate } from '../features/auth/guards/SessionGate';
import { selectSessionStatus } from '../features/auth/session/session.slice';
import { CityBackdrop } from '../features/city-scene/CityBackdrop';
import { useAppSelector } from './store';

const CITY_ROUTES = [ROUTES.login, ROUTES.forgotPassword, ROUTES.resetPassword];

/** Around every page. Pages in AuthLayout get the city behind them. */
export function RootLayout() {
  const { pathname } = useLocation();
  const status = useAppSelector(selectSessionStatus);
  const isSettled = status === 'signedIn' || status === 'signedOut';

  return (
    <CityBackdrop
      isShown={isSettled && CITY_ROUTES.some((route) => matchPath(route, pathname))}
      isFlyingOut={status === 'signedIn'}
    >
      <SessionGate />
    </CityBackdrop>
  );
}
