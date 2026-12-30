import { createBrowserRouter, Navigate } from 'react-router';
import { AuthLayout } from '../components/layout/AuthLayout';
import { ROUTES } from '../config/routes';
import { GuestOnly } from '../features/auth/guards/GuestOnly';
import { RequireSession } from '../features/auth/guards/RequireSession';
import { ChangePasswordPage } from '../features/auth/pages/ChangePasswordPage';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { PasskeysPage } from '../features/auth/pages/PasskeysPage';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage';
import { HomePage } from '../features/home/HomePage';
import { SettingsLayout } from '../features/settings/SettingsLayout';
import { AppLayout } from './AppLayout';
import { ErrorPage } from './ErrorPage';
import { NotFoundPage } from './NotFoundPage';
import { RootLayout } from './RootLayout';

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          {
            element: <GuestOnly />,
            children: [
              { path: ROUTES.login, element: <LoginPage /> },
              { path: ROUTES.forgotPassword, element: <ForgotPasswordPage /> },
            ],
          },
          // Not guest-only: an emailed link must work even in a signed-in browser.
          { path: ROUTES.resetPassword, element: <ResetPasswordPage /> },
        ],
      },
      {
        element: <RequireSession />,
        children: [
          {
            // The navbar shows each page's `handle.title`.
            element: <AppLayout />,
            children: [
              { path: ROUTES.home, element: <HomePage />, handle: { title: 'Home' } },
              {
                path: ROUTES.settings,
                element: <SettingsLayout />,
                children: [
                  { index: true, element: <Navigate to={ROUTES.passkeys} replace /> },
                  {
                    path: ROUTES.passkeys,
                    element: <PasskeysPage />,
                    handle: { title: 'Passkeys' },
                  },
                  {
                    path: ROUTES.changePassword,
                    element: <ChangePasswordPage />,
                    handle: { title: 'Change password' },
                  },
                ],
              },
            ],
          },
        ],
      },
      // Addresses used before these pages moved into Settings.
      { path: '/account/passkeys', element: <Navigate to={ROUTES.passkeys} replace /> },
      {
        path: '/account/change-password',
        element: <Navigate to={ROUTES.changePassword} replace />,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
