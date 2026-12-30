# ADR-0006: Live 3D city behind the sign-in pages

- Status: Accepted
- Date: 2026-12-29
- Decision owners: NEXTWAY project stakeholders
- Related requirements and ADRs: [Frontend architecture](../architecture/frontend-architecture.md), [ADR-0004](./0004-react-frontend-and-browser-session.md)

## Context and problem

The project owner found the first sign-in page too traditional. They asked for a realistic, futuristic one: the form in the centre, and behind it Dubai with bikes and vans collecting and delivering parcels.

## Decision drivers

- Signing in must stay as fast and dependable as before.
- The sign-in page must not send visitors' details to another company.
- It must work on phones and slow computers, and for people who avoid motion.

## Options considered

| Option | Benefits | Trade-offs / risks |
| --- | --- | --- |
| Our own scene with Three.js and OpenStreetMap data | Real streets and towers, full control of the look, no outside service | About 230 kB (compressed) of extra download; our own drawing code to maintain |
| Map service such as Mapbox or Google | Ready-made 3D map | Cost per visit, an API key, and visitors' addresses sent to the service |
| Recorded video | Simple | Large file, visibly repeats, cannot react to signing in |

## Decision

Draw our own scene with Three.js in `features/city-scene`. The map is built once from OpenStreetMap by `scripts/build-dubai-map.mjs` and stored in the app.

- The form appears first. A still picture is behind it at once, and the live city fades in when it is ready.
- After signing in, the camera flies into the city for under a second while the next page is already open below it.
- Reduced motion, data saver, no graphics card, and slow graphics get the still picture. A graphics card imitated in software counts as none, because it froze the page for seconds. The scene lowers its quality before giving up, and stops while its tab is hidden.
- A pause button is always offered while the city moves.

This is an exception to "animations use CSS only" in ADR-0004, for this scene only.

## If an outside service disappears

| What disappears | Effect on the running app |
| --- | --- |
| OpenStreetMap | None. The map is a file in this repository, and only the credit link would stop opening |
| Three.js on npm | None. `npm run build` copies it into our own files. Only a new installation would need another source, such as a private npm mirror |
| Our own live-city file fails to load | The still picture stays, and signing in works |

Browsers never download anything for this page from outside our own server.

## Consequences

- Positive: The sign-in page shows what NEXTWAY does. No other site is contacted.
- Negative and operational implications: Changing the look requires knowledge of 3D graphics, and new still pictures from `scripts/render-city-stills.mjs`.
- Security, data, migration, and testing implications: The vehicles are decoration and never show real deliveries. OpenStreetMap data is under the ODbL licence, so the credit on the page must stay.

## Approval and follow-up

The project owner approved the design, Three.js, and the OpenStreetMap download on 2026-12-29.
