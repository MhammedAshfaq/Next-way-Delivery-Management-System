import { Outlet } from 'react-router';
import { Logo } from '../brand/Logo';

/**
 * Frame for pages used while signed out: one form on a dark glass card. The city behind it comes
 * from RootLayout, and its credit and pause button use the space left free at the bottom.
 */
export function AuthLayout() {
  return (
    <div className="theme-night relative z-10 grid min-h-dvh grid-rows-[auto_1fr_auto] text-body">
      <header className="px-6 py-5 lg:px-10 lg:py-8">
        <Logo />
      </header>
      <main className="flex items-center justify-center px-4 py-2">
        <div className="w-full max-w-md rounded-2xl border border-line bg-glass p-6 shadow-2xl shadow-black/60 backdrop-blur-md sm:p-9">
          <Outlet />
        </div>
      </main>
      <footer className="flex h-14 items-center px-6 lg:h-24 lg:px-10">
        <p className="hidden text-lg font-semibold text-ink lg:block">
          Every consignment, from collection to doorstep.
        </p>
      </footer>
    </div>
  );
}
