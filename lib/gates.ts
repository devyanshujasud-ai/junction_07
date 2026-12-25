import type { ParkingLane, ParkingPass, Point } from "./data";

// Demonstration geometry in metres. Slots alternate across the road (A01, B01, A02…).
export const spacing = 5.6,
  bayDepth = 2,
  emergencyWidth = 3.5;
export const cars = {
  Compact: { width: 1.7, front: 3.05, rear: 0.85, radius: 4.5 },
  Sedan: { width: 1.8, front: 3.5, rear: 1, radius: 5 },
  SUV: { width: 2, front: 3.85, rear: 1.05, radius: 5.6 },
};
export type Incident = {
  penaltyId?: string;
  bay: number;
  opened: number;
  match: string | null; // local pass ID, "sample", or an unknown vehicle
  stage: "driver" | "operator" | "moved" | "cleared";
  target?: number;
  closed?: number;
};
export type Gate = {
  lane: string;
  slot: number;
  width: number;
  road: number;
  car: keyof typeof cars;
  turn: 1 | -1;
  verified: boolean;
  incident?: Incident;
};
export function supportsGates(l: ParkingLane) {
  return !l.listing && !l.oddEven && l.vehicles.includes("Car");
}
export const bayName = (n: number) =>
  (n % 2 ? "B" : "A") + String(Math.floor(n / 2) + 1).padStart(2, "0");
export const center = (slot: number) => (Math.floor(slot / 2) + 0.5) * spacing;
export const gateName = (g: Gate) => "G-" + bayName(g.slot);
export function openCase(g: Gate) {
  return g.incident?.stage === "cleared" ? undefined : g.incident;
}

export type Pose = { x: number; y: number; angle: number; corners: Point[] };
export function exitPath(g: Gate): Pose[] {
  const car = cars[g.car],
    side = g.slot % 2 ? -1 : 1;
  // Rear axle travels straight, then turns through a quarter circle. A
  // 15 cm margin surrounds the body, including the front and rear overhangs.
  const poses: Pose[] = [];
  for (let i = -24; i <= 60; i++) {
    const theta = (Math.max(i, 0) * Math.PI) / 120;
    const x = center(g.slot) + g.turn * car.radius * (1 - Math.cos(theta));
    const y =
      (side === 1 ? 0 : g.road) +
      side * (-0.65 + Math.min(i, 0) * 0.2 + car.radius * Math.sin(theta));
    const dx = g.turn * Math.sin(theta),
      dy = side * Math.cos(theta);
    const box: Point[] = [];
    for (const [along, across] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const a = along === 1 ? car.front + 0.15 : -car.rear - 0.15,
        b = across * (car.width / 2 + 0.15);
      box.push([x + a * dx - b * dy, y + a * dy + b * dx]);
    }
    poses.push({
      x,
      y,
      angle: (Math.atan2(dy, dx) * 180) / Math.PI,
      corners: box,
    });
  }
  return poses;
}

// Separating axes of the parked bay and the moving vehicle footprint.
function intersects(box: Point[], x: number, y: number) {
  const [a, b, c] = box;
  for (const [u, v] of [
    [1, 0],
    [0, 1],
    [a[0] - b[0], a[1] - b[1]],
    [b[0] - c[0], b[1] - c[1]],
  ]) {
    const projections = box.map(([px, py]) => (px - x) * u + (py - y) * v);
    const radius = (spacing / 2) * Math.abs(u) + (bayDepth / 2) * Math.abs(v);
    if (Math.min(...projections) > radius || Math.max(...projections) < -radius)
      return false;
  }
  return true;
}
export type Reason = "Entrance" | "Turning" | "Emergency";
const cache = new WeakMap<
  Gate,
  { capacity: number; zones: Map<number, Reason> }
>();
export function exclusions(g: Gate, capacity: number) {
  const saved = cache.get(g);
  if (saved?.capacity === capacity) return saved.zones;
  const zones = new Map<number, Reason>(),
    path = exitPath(g);
  for (let n = 0; n < capacity; n++) {
    const x = center(n),
      y = n % 2 ? g.road - bayDepth / 2 : bayDepth / 2;
    const distance = Math.abs(x - center(g.slot));
    if (n % 2 === g.slot % 2 && distance <= (spacing + g.width) / 2 + 0.5)
      zones.set(n, "Entrance");
    else if (
      distance < spacing * 3 &&
      path.some((p) => intersects(p.corners, x, y))
    )
      zones.set(n, "Turning");
    // On narrow streets keep the B curb clear for emergency vehicles.
    else if (g.road - bayDepth * (n % 2 ? 2 : 1) < emergencyWidth)
      zones.set(n, "Emergency");
  }
  cache.set(g, { capacity, zones });
  return zones;
}
export function protection(gates: Gate[], l: ParkingLane) {
  const zones = new Map<number, Reason>();
  for (const g of gates) {
    if (!g.verified || g.lane !== l.id) continue;
    for (const [slot, reason] of exclusions(g, l.capacity)) {
      if (
        !zones.has(slot) ||
        reason === "Entrance" ||
        (reason === "Turning" && zones.get(slot) === "Emergency")
      )
        zones.set(slot, reason);
    }
  }
  return zones;
}

// Known check-ins stay in their assigned bay. Other occupancy is only a
// lane-wide estimate, so conservatively allocate it to eligible bays first.
export function inventory(
  l: ParkingLane,
  gates: Gate[],
  pass: ParkingPass | undefined,
  count: number,
) {
  const zones = protection(gates, l);
  const occupied = new Set<number>();
  if (pass?.lane === l.id && pass.bay !== undefined && pass.bay < l.capacity)
    occupied.add(pass.bay);
  for (const g of gates) {
    if (g.lane !== l.id) continue;
    const incident = openCase(g);
    if (
      incident?.stage === "moved" &&
      incident.target !== undefined &&
      (incident.match === "sample" || incident.match !== pass?.id)
    ) {
      occupied.add(incident.target);
      count++;
    }
  }
  for (let n = 0; n < l.capacity && occupied.size < count; n++)
    if (!zones.has(n)) occupied.add(n);
  return { zones, occupied };
}
export function availableBays(
  capacity: number,
  zones: Map<number, Reason>,
  occupied: Set<number>,
  origin = 0,
  road = 7.5,
) {
  return Array.from({ length: capacity }, (_, n) => n)
    .filter((n) => !zones.has(n) && !occupied.has(n))
    .sort(
      (a, b) => bayDistance(a, origin, road) - bayDistance(b, origin, road),
    );
}
export function bayDistance(a: number, b: number, road = 7.5) {
  return (
    Math.round(
      Math.hypot(center(a) - center(b), a % 2 === b % 2 ? 0 : road - bayDepth) *
        10,
    ) / 10
  );
}

export function dimensionsError(g: Gate) {
  if (!Number.isFinite(g.width) || g.width < 2.6 || g.width > 6)
    return "Use a gate width between 2.6 and 6 metres.";
  if (!Number.isFinite(g.road) || g.road < 6 || g.road > 12)
    return "Use a street width between 6 and 12 metres.";
  const car = cars[g.car];
  // Peak depth of the outside front corner on the circular arc.
  if (
    Math.hypot(car.radius + car.width / 2 + 0.15, car.front + 0.15) - 0.65 >
    g.road
  )
    return "This turn crosses the opposite curb. Check the vehicle and street measurements.";
  return "";
}

export type GateAction =
  | { type: "skip"; gate: Gate; id: string }
  | { type: "submit"; gate: Gate }
  | { type: "approve" | "remove" | "verify" | "escalate"; gate: Gate }
  | { type: "report"; gate: Gate; bay: number; sample: boolean }
  | { type: "move"; gate: Gate; bay: number };

// Ending a session must not silently cancel a resident's request.
export function escalateUnmatched(gates: Gate[], activeId?: string): Gate[] {
  return gates.map((g) => {
    const alert = openCase(g);
    if (
      alert?.stage !== "driver" ||
      alert.match === "sample" ||
      alert.match === activeId
    )
      return g;
    return { ...g, incident: { ...alert, stage: "operator" } };
  });
}
