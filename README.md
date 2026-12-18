<div align="center">

<img src="public/header-pin.svg" width="46" alt="">

# GalliGrid

**Find a galli. Free the main road.**

A side-street parking prototype for Sitabuldi, Dharampeth and Sadar in Nagpur.

[**Open the interactive demo**](https://junction-07.vercel.app/) · [Two-minute walkthrough](DEMO_GUIDE.md) · [Try the impact model](https://junction-07.vercel.app/impact)

</div>

[![GalliGrid recommends Variety Square Lane and draws a 340 m walking route to Sitabuldi Interchange on the 3D map.](docs/images/parking.webp)](https://junction-07.vercel.app/)

**Would you walk five minutes to avoid circling a busy main road?** In the Sitabuldi demo, GalliGrid finds 12 open spaces on Variety Square Lane, a 340 m walk from the metro. Drivers can compare nearby side streets (*gallis*) by walking distance, availability, price and how recently each count was updated.

**36 simulated lanes** · **3 neighbourhoods** · **English, हिन्दी and मराठी** · **No sign-in or API keys**

> [!IMPORTANT]
> The city is an independent, browser-based simulation. The separate USB monitor can show real hardware readings. The map, parking rules, prices and availability are illustrative. Never use the demo for real navigation or as permission to park.

## Connect a real ESP32

[Open the parking monitor](https://junction-07.vercel.app/hardware) · [Arduino sketch](public/firmware/GalliGrid/GalliGrid.ino)

[![Three-bay parking monitor in preview mode showing two sample cars, one vacancy and sample readings.](docs/images/esp32.webp)](https://junction-07.vercel.app/hardware)

1. Use a USB data cable and desktop Chrome or Edge. Install **esp32 by Espressif Systems**, **Adafruit GFX**, **Adafruit SSD1306** and their dependencies in Arduino IDE. Open `GalliGrid.ino` in a folder named `GalliGrid`. Select your ESP32 board and port, then upload once.
2. Close Serial Monitor and Serial Plotter. In **Menu → ESP32 parking**, click **Connect ESP32** and select that port. The board may reboot when opened. Wait for **LIVE USB**.
3. Test one bay at a time. Check the OLED against the billboard. The two ultrasonic sensors use TRIG/ECHO pairs 5/18 and 19/23. A reading below 15 cm means parked. A timeout means unknown. The IR input on GPIO 27 is active low. The 128×64 SSD1306 uses SDA 21, SCL 22 and address `0x3C`. Use 3.3 V safe inputs and level-shift any 5 V outputs.
4. Keep the tab open. Disconnect before reprogramming. The page reads newline-delimited frames at 115200 baud. For example, `GG1,8,25,0,1` means 8 cm, 25 cm, IR low and OLED detected at boot. An ultrasonic timeout is `-1`. Three seconds without a valid frame clears all live counts.

USB data stays in the connected tab. It does not change the 36 simulated lanes or broadcast to other visitors. The **Preview animation** button uses labelled sample data. If you see no frames, check the port, cable and uploaded firmware. An OLED-only sketch does not transmit readings.

## Try it in 90 seconds

On the [map](https://junction-07.vercel.app/), choose **Start Live Demo** (**Live Demo** on mobile) for a nine-step guided tour. To test the parking logic yourself, try this sequence in a fresh browser session.

| Step | Action | What to look for |
| --- | --- | --- |
| 1 | In Sitabuldi, choose **Car** → **Find best parking**. | Compare the walk, fee and available spaces. Select the confidence percentage to see how it was calculated. |
| 2 | Open the [lane simulator](https://junction-07.vercel.app/simulator). Keep **Variety Square Lane** in **Open street** mode. | The simulated junction sign starts at 12 spaces. |
| 3 | Select **Vehicle entered**, then **Confirm parked**. | Entry alone leaves 12 spaces. Confirmation changes the count to 11. A vehicle passing through should never consume a parking space. |
| 4 | Return to **Parking map** in the same tab. | The map and recommendation list now use the updated count. |

Use **Menu → Reset Demo** to restore the original data. This clears local passes, reports, listings and simulation changes.

| [Lane simulator](https://junction-07.vercel.app/simulator) | [Municipal dashboard](https://junction-07.vercel.app/dashboard) |
| --- | --- |
| [![Simulated ESP32, street layout, entry controls and a junction sign showing 12 spaces.](docs/images/sensor.webp)](docs/images/sensor.webp) | [![Operator dashboard showing occupancy, sensor coverage, restrictions and high-demand locations.](docs/images/dashboard.webp)](docs/images/dashboard.webp) |
| Test passing traffic, confirmed parking and sensor outages. | Restrict a lane, then check whether the driver can still select it. |

## How a recommendation is made

1. **Check eligibility.** Exclude full, blocked, restricted and out-of-hours lanes. Apply vehicle compatibility, maximum walk, accessibility and fee filters. Exclude estimates that are at least 45 minutes old.
2. **Rank eligible lanes.** The [scoring function](lib/store.ts) awards up to 35 points for a shorter walk, 25 for a higher share of free spaces, 20 for confidence, 10 for a lower fee and 10 for lower forecast demand.
3. **Show the evidence.** The driver can inspect the source, age and confidence of an estimate. Sensor freshness, community reports and recent check-ins contribute to confidence. Conflicting reports and older information reduce it.

A “lane full” report can temporarily suppress a recommendation. A “space available” report cannot create capacity. Reports expire after ten minutes. A simulated check-in holds one space until checkout or expiry.

### Other ways to try GalliGrid

- **[Quick finder and QR](https://junction-07.vercel.app/find)** — Try English, Hindi or Marathi. Select a vehicle, search for `सदर बाजार` and find the nearest eligible lane. Voice input depends on browser support and permission.
- **[Parking pass](https://junction-07.vercel.app/pass)** — Check in from a lane’s detail page, download a QR pass, extend the session or check out.
- **[Galli-Share](https://junction-07.vercel.app/share)** — Explore private spaces or [list a space as an owner](https://junction-07.vercel.app/owner). Reservations and payments are simulated.

## Could side streets absorb main-road parking?

The [impact simulator](https://junction-07.vercel.app/impact) keeps total demand fixed so the effect of moving vehicles is visible. Its default scenario starts with 155 vehicles, 109 usable side-street bays, 50% adoption and 60% sensor coverage.

| Default scenario | Before | After |
| --- | ---: | ---: |
| Vehicles on the main road | 120 | 72 |
| Vehicles in side streets | 35 | 83 |
| **Total vehicles** | **155** | **155** |

**48 vehicles move in this model.** The [calculation](lib/store.ts) scales adoption by a coverage factor and caps the result at remaining capacity. At 60% sensor coverage the model uses a factor of 0.5 + 0.6 ÷ 2 = 0.8. That gives 120 × 0.50 × 0.80 = 48, within the 74 vacant bays. Set adoption to zero to see the shift disappear.

[![Impact simulator with adjustable demand, participating lanes, capacity, adoption and sensor coverage.](docs/images/impact.webp)](https://junction-07.vercel.app/impact)

These are scenario outputs, not measured results in Nagpur. A [proposed pilot](https://junction-07.vercel.app/about) would start with 5–10 verified lanes in Sitabuldi. Compare main-road parking counts and search times at matching hours before and after the trial. Track incorrect availability reports, resident complaints and emergency access alongside utilisation.

## Run locally

Use Node.js 22 or 24 and npm. No database, map token or environment file is required.

```sh
git clone https://github.com/devyanshujasud-ai/junction_07.git
cd junction_07
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). To test the map without WebGL, open the [Canvas fallback](http://localhost:3000/?fallback=1).

### Verification

| Command | Checks |
| --- | --- |
| `npm test` | [Simulation rules](tests/simulation.test.ts), [street geometry and walking routes](tests/geometry.test.ts) |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `node tests/board.mjs` | [USB integration](tests/board.mjs) with a mock serial port, signal loss, recovery and unplug |
| `npm run test:browser` | [Chromium walkthrough](tests/browser.mjs), language persistence, keyboard controls, Canvas fallback and six viewport widths from 360 to 1920 px |
| `npm run build` then `npm start` | Production build and local server |

Run browser tests in a second terminal while the app is running. They use `/usr/bin/chromium` when available. Otherwise run `npx playwright install chromium` first. For another port, use `BASE_URL=http://localhost:3100 npm run test:browser`.

## Engineering notes

| Layer | Implementation |
| --- | --- |
| Interface | [Next.js App Router](app/), React, TypeScript and Tailwind CSS. [Header and language controls](components/Shell.tsx) share the selected language with the [finder](components/ui.tsx). |
| Parking data | [Seed data](lib/data.ts) and a [Zustand store](lib/store.ts) connect the driver, sensor, host and operator views in one browser session. |
| Street network | [Street geometry](lib/network.ts) supplies parking segments, parcel corners, walking paths and distances. The displayed walk follows the same network used for ranking. |
| 3D map | [MapLibre camera](components/Map.tsx) and a [Canvas renderer](lib/city.ts) draw the bundled city without remote tiles. [Building rendering](lib/architecture.ts) uses simpler silhouettes during movement and restores detail when the camera settles. |
| Analytics | [Operator dashboard](components/Dashboard.tsx), [Recharts visualisations](components/Graph.tsx) and [scenario controls](components/Impact.tsx) expose the simulation state. |

<details>
<summary><strong>Regenerate the seven building models in Blender</strong></summary>

The app ships with [prebuilt geometry](lib/buildings.json). Blender is only required to edit or regenerate the models. With Blender 4.3 on your path, run the [generator](tools/build_city.py) from the repository root.

```sh
blender -b -t 2 -P tools/build_city.py -- /absolute/path/to/GalliGrid.blend
```

Replace the output path with a writable location. The script exports the web geometry and an editable scene containing an arcade, courtyard apartments, a terrace block, a mill, two towers and a metro interchange.

</details>

### Data and deployment boundaries

- The browser stores demo state locally. There is no authentication, shared backend, cross-device synchronisation or remote sensor feed. Downloaded passes are snapshots of local records.
- The parking finder supports three languages. Operator tools use English. Optional geolocation is limited to the selected demo area. Speech recognition may use the browser provider’s service.
- Street layouts and buildings are schematic. The project has no municipal affiliation. A real deployment would require verified parking permissions, surveyed routes and field validation.

[Deployment guide](VERCEL_DEPLOYMENT.md) · [Presentation guide](DEMO_GUIDE.md) · [Open GalliGrid](https://junction-07.vercel.app/)
