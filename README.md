# GalliGrid

**Find a Galli. Free the Main Road.** A browser-based hackathon prototype for side-lane parking in Sitabuldi, Dharampeth and Sadar, Nagpur.

## Run it

Use Node.js 22 or 24 and npm. No keys, database, login or external map provider are required.

```sh
npm ci
npm run dev
```

Open http://localhost:3000 and choose **Start Live Demo**. The menu opens all screens and **Reset Demo**. Reset clears the simulated sessions, reports, settings and host listings in this browser.

| Command | Purpose |
| --- | --- |
| npm run dev | Next.js development server |
| npm run typecheck | TypeScript checks |
| npm run lint | ESLint |
| npm test | Simulation tests |
| npm run build | Optimized Next.js build |
| npm start | Serve a completed build |
| npm run test:browser | Playwright smoke tests against a running server |

Browser tests use system Chromium at /usr/bin/chromium when available. Otherwise install a test browser with `npx playwright install chromium`. The tests default to port 3000. Override with `BASE_URL=http://localhost:3100 npm run test:browser` for a different test server.

## Structure

- `app/` holds the App Router shell, root map, dynamic screen routing, favicon and responsive Tailwind/CSS styling.
- `components/Map.tsx`, `Home.tsx` and `lib/city.ts` implement discovery, camera controls, the bundled city model and the projected Canvas renderer. MapLibre handles the interactive geographic camera. Without WebGL the same local scene has pointer, zoom, rotation and pitch controls. Append `?fallback=1` to exercise this path.
- `lib/data.ts` defines destinations, 36 seeded lanes, vehicle types and scenario inputs. `lib/store.ts` owns eligibility, ranking, sensors, reports, sessions and shared totals in a persisted Zustand store.
- `components/Parking.tsx` implements `/lane/[id]` and `/pass`. The multilingual `/find` route includes voice input and a downloadable QR sign. `/share` and `/owner` share the private listings.
- `/hardware`, `/dashboard`, `/impact` and `/about` cover the illustrated ESP32 and LED simulation, Recharts analytics, scenario model and pilot proposal. `components/Tour.tsx` runs a nine-step guided demonstration.
- `tests/` contains regression tests and a Chromium walkthrough.

## How the simulation works

The simulation clock for opening hours starts at 14:00 and advances with elapsed time. Ticket timestamps use the actual clock in India. Eligible lanes must be open, fresh, compatible, unblocked and have space. Ranking adds normalized scores for walk distance (35%), free share (25%), estimated confidence (20%), lower hourly fee (10%) and lower forecast demand (10%).

Confidence combines a baseline, sensor freshness, community reports, recent check-ins, age and conflict penalties. Reports expire in ten minutes. One person can report once per lane per minute. A full report temporarily suppresses availability. An available report cannot manufacture capacity. Sensor heartbeats refresh online estimates. Information older than 45 minutes is excluded. A check-in holds one simulated unit until checkout or expiry. Controlled-entry estimates reconcile with confirmations. Open-street traffic alone never books a space.

The illustrative impact model moves drivers between two inventories while keeping total demand fixed. The default scenario has 155 vehicles, 109 effective side-lane bays and 35 initially occupied bays. Forty-eight vehicles move into side lanes. The impact page also accepts a snapshot of the open network.

## Scope and limits

- All lane geometry, distances, rules, charges, reports, sensors, demand curves and availability are illustrative. The map is an original local schematic anchored around approximate Nagpur locations. Landmark and metro alignments are approximate. Never use it for real navigation or as evidence of permission to park.
- Data is local to the browser. There is no authentication, real payment, real reservation, government affiliation, background service or cross-device sync. QR passes reference a local record. Downloaded passes are snapshots. A public check-in is a report and offers no authorization or towing protection.
- Optional speech recognition depends on browser support, permissions and the browser provider. Text and preset destinations remain available. Geolocation is optional and limited to the selected demo area. The simple finder supports English, Hindi and Marathi. Operator tools use English.
- No map tiles or fonts are fetched from external services. The app still needs its own Next.js server and assets. Measured benefits and hardware costs require pilot validation.

See [the judge presentation](DEMO_GUIDE.md) and [Vercel deployment guide](VERCEL_DEPLOYMENT.md).

## Editing the city model

The web app loads seven local building meshes from `lib/buildings.json`. The Blender source generator in `tools/build_city.py` creates separate collections for the arcade, courtyard apartments, terrace block, hipped-roof mill, office tower, residential tower and metro interchange. From the repository root, regenerate the web geometry and an editable Blender scene with Blender 4.3:

```sh
blender -b -t 2 -P tools/build_city.py -- /absolute/path/to/GalliGrid.blend
```

Blender is only needed to regenerate models. The renderer in `lib/architecture.ts` fits each mesh to its parcel and uses cached window and balcony textures instead of drawing thousands of individual window faces. During camera movement it uses simpler silhouettes and restores detail when the camera settles. The street network in `lib/network.ts` supplies the parcel corners, parking segments, walking paths and distances. Building heights compress where they would obscure highlighted paths. These models illustrate a neighbourhood and do not reproduce surveyed Nagpur buildings.
