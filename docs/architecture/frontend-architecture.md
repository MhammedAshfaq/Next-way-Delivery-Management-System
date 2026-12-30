# Frontend architecture

Status: sign-in, password and passkey pages, the signed-in frame, and the users, admins, and merchants pages are implemented. Delivery and other administration screens are not. Decisions are recorded in [ADR-0004](../adr/0004-react-frontend-and-browser-session.md) and [ADR-0006](../adr/0006-live-city-behind-sign-in.md).

## Source layout

All paths are under `apps/frontend/src`.

| Folder | Contents |
| --- | --- |
| `app` | Router, Redux store, signed-in frame, and error pages; the only folder that connects features |
| `components/ui` | Reusable building blocks: `Button`, `ButtonLink`, `IconButton`, `IconLink`, `TextField`, `PasswordField`, `PhoneField`, `CountryField`, `SelectField`, `SearchField`, `DataTable`, `RowActions`, `Details`, `Alert`, `Spinner`, `Icon`, `PageHeading`, `LoadState`, `RecordNotFound`, `Pagination`, `ConfirmDialog` |
| `components/brand` | `Logo` and the `DeliveryRoute` drawing |
| `components/layout` | `AuthLayout` for signed-out pages, `Navbar`, `MenuItem`, `PageTabs`, and `SidebarResizer` for signed-in pages, and `StatusScreen` for full-page states |
| `features/<feature>` | Pages, components, API calls, and state that belong to one feature |
| `hooks` | Shared hooks, including `useForm` |
| `assets/flags` | Country flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT). For a new country, add its flag here and a line to `config/countries.ts` |
| `lib` | `api-client.ts`, the only code that calls `fetch`; `parse.ts`, which checks the shape of responses; `format.ts`, for dates and phone numbers; `theme.ts`, which applies light or dark mode; and `validation.ts`, the rules that forms share |
| `config` | Route paths, and the supported countries with their phone codes and tax numbers |

`components`, `hooks`, and `lib` never import from `features`. Move a component from a feature to `components` when a second feature needs it.

## Pages

| Path | Who sees it |
| --- | --- |
| `/login`, `/forgot-password` | Signed-out users; signed-in users are sent on |
| `/reset-password?token=...` | Anyone with an emailed link |
| `/`, `/settings/passkeys`, `/settings/change-password` | Signed-in users; others go to sign in and then return |
| `/users` | Everyone who is not an admin. The menu shows it to users with `users:read` |
| `/users/admins` | The Admins tab beside it, with the same columns |
| `/users/new` | Linked for anyone who may create at least one role. The form offers only those roles, never Super Admin |
| `/users/:id` | Details of a user or admin, opened from their code or name |
| `/users/:id/edit` | Linked for users with `users:update`; for admins, only super-admins |
| `/merchants` | The merchants. The menu shows it to users with `merchants:read` |
| `/merchants/new`, `/merchants/:id`, `/merchants/:id/edit` | Create, details, and edit pages, linked for users with the matching `merchants:` permission |
| Anything else | "No page at this address". `/users/report` counts too: the API refuses `report` as an id, and the user and merchant pages show the same message inside the frame |
| `/notifications` | Signed-in users. Always empty for now; what creates a notification, and its API, are TBD |
| `/settings` | Opens `/settings/passkeys` |
| `/account/passkeys`, `/account/change-password` | Old addresses; they open the same page in settings |

Signed-in pages share one navbar and one menu in `app/AppLayout.tsx`. The menu is on the left from 768 px wide, and a bar at the bottom on smaller screens. The navbar shows the page name, or the logo on small screens, and in the right corner a light or dark mode button and the user's first and last name (first name only on small screens). Notifications and Sign out are at the bottom of the left menu, and in the navbar on small screens.

Users can drag the left menu's right edge to resize it, or focus the edge and use the arrow keys. A narrow menu, or the button in the navbar, shows icons only. `useSidebar` keeps the choice in `localStorage`, so it belongs to the browser and not to the account.

Build a list page from `SearchField`, `DataTable`, and `Pagination`, with `useListParams` keeping the page and search text in the address. `features/users/components/UserListView.tsx` is the example: the feature supplies only its columns and API call.

Account pages are sections of `features/settings/SettingsLayout.tsx`.

Signing out from the menu asks first. Use `ConfirmDialog` for actions that are easy to start by mistake or hard to undo, not for every form.

Every role uses the same sign-in page. `GET /auth/me` returns the signed-in user's names, theme, and permissions. Pages read them with `useSignedInUser` and decide what to show with `hasPermission`; the backend enforces access. Pages load their data with `useAuthorizedLoad` and show `LoadState` until it arrives.

## Session

- `SessionGate` restores a saved session before any page renders. If the server cannot be reached, it keeps the session and offers a retry.
- `usePasskeyLogin` offers passkeys in the username field's suggestions and through a button. A device handles one request at a time, so only one of them is active.
- `withAccessToken` in `session.thunks.ts` must wrap every signed-in API call. It refreshes an expired token, and simultaneous calls share one refresh because a refresh token works only once.
- `RequireSession` and `GuestOnly` only decide what to show. The backend enforces access.
- Requests stop after 20 seconds and show a message.

## Look and motion

- Theme colors are named in `style.css`. Navy (`frame`) frames the app; high-visibility orange (`signal`) marks the main action and the active route. Use the names, not raw colors.
- Users choose light or dark mode, saved as `theme` on their account by `PATCH /auth/me`. `data-theme` on `<html>` gives the color names dark values. `ink` is for text and turns white in dark mode, so use `frame` for navy backgrounds. The browser also keeps the last theme, so a reload does not flash light.
- The parcel drawing follows NEXTWAY's journey: collection, sorting hub, delivery.
- Signed-out pages show one form on a dark glass card. The `theme-night` class in `style.css` gives the color names dark values, so the same components work on both.
- Animations are short, CSS only, and never delay a request or a click. They are turned off for users who prefer reduced motion. The city is the only exception to CSS.

## The city behind the sign-in pages

Why it exists and what it costs is in [ADR-0006](../adr/0006-live-city-behind-sign-in.md). The code is in `features/city-scene`; paths below start there unless they start with `scripts`.

| Part | Job |
| --- | --- |
| `CityBackdrop.tsx`, `CityStage.tsx` | Decide when to show the city, the still picture, the pause button, and the flight after signing in |
| `scene/create-city-scene.ts` | Camera, drawing loop, quality levels, and cleaning up |
| `scene/delivery.ts`, `scene/vehicles.ts` | Bikes and vans, and their pickups and drop-offs |
| `scene/materials.ts`, `scene/geometry.ts` | Sky, windows, water, traffic, and building shapes |
| `scene/scenery.ts` | Dubai Fountain, palms, and aircraft warning lights |
| `scripts/build-dubai-map.mjs` | Makes `data/dubai-map.json` from OpenStreetMap, including the delivery rounds |
| `scripts/render-city-stills.mjs` | Makes the still pictures in `assets`; run it after changing the look |

`app/RootLayout.tsx` places the city above the routes. That lets the flight play over the home page while home is already loading and usable. The scene is a separate download that starts after the form appears, and any failure leaves the still picture.

## Adding a screen

1. Create the page in `features/<feature>/pages`, built from `components/ui`.
2. Put its API calls in `features/<feature>/api` and check the response shape.
3. Add the path to `config/routes.ts`, the route to `app/router.tsx` with the page name for the navbar in `handle.title`, and a `MenuLink` to `app/AppLayout.tsx`. A new settings page goes in `SECTIONS` in `SettingsLayout.tsx` instead.
4. Cover the user's flow in `tests/e2e`.
