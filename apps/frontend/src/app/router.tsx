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
import { CreateMerchantPage } from '../features/merchants/pages/CreateMerchantPage';
import { EditMerchantPage } from '../features/merchants/pages/EditMerchantPage';
import { MerchantPage } from '../features/merchants/pages/MerchantPage';
import { MerchantsPage } from '../features/merchants/pages/MerchantsPage';
import { NotificationsPage } from '../features/notifications/NotificationsPage';
import { SettingsLayout } from '../features/settings/SettingsLayout';
import { AdminsPage } from '../features/users/pages/AdminsPage';
import { CreateUserPage } from '../features/users/pages/CreateUserPage';
import { EditUserPage } from '../features/users/pages/EditUserPage';
import { UserPage } from '../features/users/pages/UserPage';
import { UsersPage } from '../features/users/pages/UsersPage';
import { UsersLayout } from '../features/users/UsersLayout';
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
                element: <UsersLayout />,
                children: [
                  { path: ROUTES.users, element: <UsersPage />, handle: { title: 'Users' } },
                  { path: ROUTES.admins, element: <AdminsPage />, handle: { title: 'Admins' } },
                ],
              },
              {
                path: ROUTES.createUser,
                element: <CreateUserPage />,
                handle: { title: 'Create user' },
              },
              { path: ROUTES.user, element: <UserPage />, handle: { title: 'User details' } },
              { path: ROUTES.editUser, element: <EditUserPage />, handle: { title: 'Edit user' } },
              {
                path: ROUTES.merchants,
                element: <MerchantsPage />,
                handle: { title: 'Merchants' },
              },
              {
                path: ROUTES.createMerchant,
                element: <CreateMerchantPage />,
                handle: { title: 'Create merchant' },
              },
              {
                path: ROUTES.merchant,
                element: <MerchantPage />,
                handle: { title: 'Merchant details' },
              },
              {
                path: ROUTES.editMerchant,
                element: <EditMerchantPage />,
                handle: { title: 'Edit merchant' },
              },
              {
                path: ROUTES.notifications,
                element: <NotificationsPage />,
                handle: { title: 'Notifications' },
              },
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
