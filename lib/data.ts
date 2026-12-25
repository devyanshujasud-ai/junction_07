import { mix, segment, walkRoute, lengthOf } from "./network";
export const areas = ["Sitabuldi", "Dharampeth", "Sadar"] as const;
export type Area = (typeof areas)[number];
export const vehicles = ["Two-wheeler", "Car", "EV"] as const;
export type Vehicle = (typeof vehicles)[number];
export type Point = [number, number];
export type Destination = {
  name: string;
  area: Area;
  p: Point;
  hi: string;
  mr: string;
};
export const centers: Record<Area, Point> = {
  Sitabuldi: [79.0854, 21.1415],
  Dharampeth: [79.059, 21.141],
  Sadar: [79.078, 21.166],
};
// Schematic, metre-scale neighbourhood plans. x east, y south before camera rotation.
export const destinations: Destination[] = [
  ...areas.map((area, i) => ({
    name: ["Sitabuldi Metro Station", "Dharampeth", "Sadar"][i],
    area,
    p: [0, 0] as Point,
    hi: ["सीताबर्डी मेट्रो स्टेशन", "धरमपेठ", "सदर"][i],
    mr: ["सीताबर्डी मेट्रो स्थानक", "धरमपेठ", "सदर"][i],
  })),
  ...(
    [
      [0, "Sitabuldi Market", 280, -112, "सीताबर्डी बाज़ार", "सीताबर्डी बाजार"],
      [0, "Variety Square", -136, -118, "वैरायटी चौक", "व्हरायटी चौक"],
      [0, "Eternity Mall", 95, 184, "इटर्निटी मॉल", "इटर्निटी मॉल"],
      [
        0,
        "Maharajbagh Garden",
        -447,
        -120,
        "महाराजबाग उद्यान",
        "महाराजबाग उद्यान",
      ],
      [0, "Zero Mile", 30, -505, "ज़ीरो माइल", "झिरो माईल"],
      [0, "Yashwant Stadium", -165, 345, "यशवंत स्टेडियम", "यशवंत स्टेडियम"],
      [1, "Shankar Nagar Square", -260, 174, "शंकर नगर चौक", "शंकर नगर चौक"],
      [1, "Dharampeth Market", 210, 72, "धरमपेठ बाज़ार", "धरमपेठ बाजार"],
      [1, "Coffee House Square", -110, -210, "कॉफी हाउस चौक", "कॉफी हाऊस चौक"],
      [2, "Sadar Bazaar", 204, -126, "सदर बाज़ार", "सदर बाजार"],
      [2, "Liberty Square", -215, 151, "लिबर्टी चौक", "लिबर्टी चौक"],
      [2, "VCA Stadium", 115, 362, "वीसीए स्टेडियम", "व्हीसीए स्टेडियम"],
    ] as [number, string, number, number, string, string][]
  ).map(([a, name, x, y, hi, mr]) => ({
    area: areas[a],
    name,
    p: [x, y] as Point,
    hi,
    mr,
  })),
];
export const laneNames = [
  [
    "Variety Square Lane",
    "Temple Road",
    "Modi No. 3",
    "Maharajbagh Lane",
    "Munje Chowk",
    "Market Lane",
    "Jhansi Rani Lane",
    "Fort Road",
    "Netaji Arcade",
    "Lotus Residency",
    "Regal Chambers",
    "Station Road",
  ],
  [
    "West High Court Rd",
    "College Lane",
    "Canal Road",
    "Shankar Nagar Lane",
    "Hill Road",
    "Bajaj Lane",
    "Coffee House Lane",
    "Park Road",
    "Cedar Offices",
    "Tulip House",
    "Oak Plaza",
    "Temple Lane",
  ],
  [
    "Mount Road",
    "Residency Lane",
    "Link Road",
    "Liberty Lane",
    "Central Road",
    "Bazaar Lane",
    "Stadium Lane",
    "Palm Road",
    "Green Court",
    "Rose Villa",
    "Imperial Offices",
    "Church Lane",
  ],
];
export type ParkingRestriction =
  "Open" | "Closed" | "Restricted" | "Emergency access" | "No data";
export type PrivateListing = {
  property: string;
  amenities: string[];
  verified: boolean;
};
export type ParkingLane = {
  id: string;
  name: string;
  area: Area;
  p: Point;
  vertical: boolean;
  capacity: number;
  occupied: number;
  fee: number;
  vehicles: Vehicle[];
  open: number;
  close: number;
  status: ParkingRestriction;
  oddEven: boolean;
  accessible: boolean;
  listing?: PrivateListing;
  updated: number;
  demand: number;
  sensor: boolean;
  signal: number;
  controlled: boolean;
  entries: number;
  exits: number;
  pending: number;
  confirmed: number;
};
export const reportTypes = [
  "Space available",
  "Lane full",
  "Road blocked",
  "Parking restriction",
  "Incorrect information",
] as const;
export type CommunityReport = {
  lane: string;
  type: (typeof reportTypes)[number];
  at: number;
  mine?: boolean;
};
export type SensorEvent = { lane: string; type: string; at: number };
export type ParkingSession = {
  lane: string;
  name: string;
  vehicle: Vehicle;
  start: number;
  end: number;
  ended?: number;
  fee: number;
  private: boolean;
};
export type ParkingPass = ParkingSession & { id: string; bay?: number };
export type SimulationScenario = {
  demand: number;
  lanes: number;
  capacity: number;
  adoption: number;
  coverage: number;
};
export type DashboardMetrics = {
  capacity: number;
  occupied: number;
  free: number;
  unavailable: number;
  util: number;
  sensors: number;
};
export const scenario: SimulationScenario = {
  demand: 155,
  lanes: 10,
  capacity: 109,
  adoption: 50,
  coverage: 60,
};
export const amenities = [
  "Covered",
  "CCTV",
  "EV charging",
  "Accessible",
  "Security",
];
export function createLanes(now: number): ParkingLane[] {
  // Street indices, then orientation. Every parking run stays clear of crossings.
  const spans: [number, number, boolean][] = [
    [-2, -1, false],
    [1, 1, true],
    [1, -2, false],
    [-2, 1, true],
    [-1, 2, false],
    [2, -1, true],
    [-2, -3, true],
    [2, 2, false],
    [-3, -1, true],
    [3, 0, true],
    [-2, 3, false],
    [0, -3, false],
  ];
  return areas.flatMap((area, a) =>
    spans.map(([col, row, vertical], i) => {
      const p = mix(...segment(area, col, row, vertical), 0.5);
      const capacity = [20, 16, 24, 12, 18, 14, 20, 15, 8, 10, 8, 14][i];
      const free = [12, 6, 15, 0, 9, 4, 7, 0, 5, 8, 3, 0][i];
      const listing =
        i >= 8 && i <= 10
          ? {
              property: ["Office", "Residence", "Shop"][i - 8],
              amenities: [amenities[i - 8], "Security"],
              verified: true,
            }
          : undefined;
      return {
        id: String(a * 12 + i + 1).padStart(2, "0"),
        name: laneNames[a][i],
        area,
        p,
        vertical,
        capacity,
        occupied:
          capacity - (a && free ? Math.max(1, free - a * (i % 3)) : free),
        fee: [0, 10, 20, 0, 10, 0, 0, 0, 25, 30, 20, 0][i],
        vehicles:
          i === 4
            ? ["Two-wheeler"]
            : i === 1 || i === 9
              ? ["Car", "EV"]
              : i === 6
                ? ["Two-wheeler", "Car"]
                : [...vehicles],
        open: 6 + (i % 4),
        close: 22 + (i % 3),
        status:
          i === 7
            ? "Restricted"
            : i === 11
              ? (["Emergency access", "Closed", "No data"][
                  a
                ] as ParkingRestriction)
              : "Open",
        oddEven: i === 5,
        accessible: i % 3 === 0 || i === 2,
        listing,
        updated:
          now -
          [35, 75, 120, 55, 142, 184, 231, 48, 211, 245, 95, 321][i] * 1000,
        demand: [25, 34, 68, 95, 48, 82, 67, 89, 60, 55, 70, 80][i],
        sensor: ![4, 5, 8, 9].includes(i),
        signal: now - (15 + i * 14) * 1000,
        controlled: !!listing,
        entries: 0,
        exits: 0,
        pending: 0,
        confirmed: 0,
      } as ParkingLane;
    }),
  );
}
// Assign private hosts to unoccupied street segments near the centre first.
export function hostPoint(area: Area, lanes: ParkingLane[]): Point {
  const used = new Set(
    lanes.filter((l) => l.area === area).map((l) => l.p.join()),
  );
  for (let radius = 1; radius <= 15; radius++) {
    for (const j of [-radius, radius]) {
      for (let i = -radius; i < radius; i++) {
        const point = mix(...segment(area, i, j, false), 0.5);
        if (!used.has(point.join())) return point;
      }
    }
  }
  return mix(...segment(area, 0, 16, false), 0.5);
}
export function alignLanes(lanes: ParkingLane[]): ParkingLane[] {
  const originals = createLanes(0);
  const aligned: ParkingLane[] = [];
  for (const lane of lanes) {
    const seed = originals.find((l) => l.id === lane.id);
    aligned.push({
      ...lane,
      p: seed?.area === lane.area ? seed.p : hostPoint(lane.area, aligned),
      vertical: seed?.area === lane.area ? seed.vertical : false,
    });
  }
  return aligned;
}
export type Filters = {
  cost: string;
  access: string;
  max: number;
  confidence: boolean;
  available: boolean;
  accessible: boolean;
};
export const defaults: Filters = {
  cost: "All",
  access: "All",
  max: 1000,
  confidence: false,
  available: false,
  accessible: false,
};
const walkDistances = new Map<string, number>();
export function distance(a: Point, b: Point, area: Area) {
  const key = area + ":" + a + ":" + b;
  const cached = walkDistances.get(key);
  if (cached !== undefined) return cached;
  const path = walkRoute(area, b, a);
  const d = Math.max(
    10,
    Math.round(
      path.reduce(
        (sum, q, i) => (i ? sum + lengthOf(path[i - 1], q) : sum),
        0,
      ) / 10,
    ) * 10,
  );
  if (walkDistances.size >= 512) walkDistances.clear();
  walkDistances.set(key, d);
  return d;
}
export const mins = (d: number) => Math.ceil(d / 80);
export function age(time: number, now: number) {
  const s = Math.max(0, Math.floor((now - time) / 1000));
  return s < 60
    ? s + "s ago"
    : s < 3600
      ? Math.floor(s / 60) + "m ago"
      : Math.floor(s / 3600) + "h ago";
}
export function hours(l: ParkingLane) {
  return [l.open, l.close]
    .map((n) => String(n).padStart(2, "0") + ":00")
    .join(" – ");
}
export function clock(t: number) {
  return new Date(t).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}
export const clamp = (n: number, max: number, min = 0) =>
  Math.min(max, Math.max(min, n));
