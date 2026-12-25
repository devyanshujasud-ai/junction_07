"use client";
import {
  availableBays,
  dimensionsError,
  escalateUnmatched,
  exclusions,
  inventory,
  openCase,
  supportsGates,
  type Gate,
  type GateAction,
  type Incident,
} from "./gates";
import { postDue, type Penalty } from "./penalties";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  areas,
  clamp,
  createLanes,
  alignLanes,
  defaults,
  destinations,
  distance,
  scenario,
  type CommunityReport,
  type DashboardMetrics,
  type Destination,
  type Filters,
  type ParkingLane,
  type ParkingPass,
  type SensorEvent,
  type SimulationScenario,
  type Vehicle,
} from "./data";

export type Lang = "en" | "hi" | "mr";
export type Action =
  | "Vehicle entered"
  | "Vehicle exited"
  | "Passed through"
  | "Confirm parked"
  | "Confirm departure"
  | "Peak hour"
  | "Toggle sensor"
  | "Switch mode"
  | "Reset simulation";
export type Data = {
  lanes: ParkingLane[];
  passes: ParkingPass[];
  gates: Gate[];
  penalties: Penalty[];
  reports: CommunityReport[];
  events: SensorEvent[];
  now: number;
  epoch: number;
  dest: Destination;
  vehicle: Vehicle;
  selected: string;
  hardware: string;
  lang: Lang;
  scenario: SimulationScenario;
  filters: Filters;
  traffic: boolean;
};
function initial(now: number): Data {
  const lanes = createLanes(now);
  return {
    lanes,
    passes: [],
    gates: [],
    penalties: [],
    reports: lanes
      .filter((l) => l.status === "Open" && !l.listing)
      .map((l, i) => ({
        lane: l.id,
        type: l.capacity === l.occupied ? "Lane full" : "Space available",
        at: now - (2 + (i % 6)) * 60000,
      })),
    events: [],
    now,
    epoch: now,
    dest: destinations[0],
    vehicle: "Car",
    selected: "",
    hardware: "01",
    lang: "en",
    scenario,
    filters: defaults,
    traffic: false,
  };
}
export const recent = (s: Data, id: string) =>
  s.reports.filter((r) => r.lane === id && s.now - r.at < 600000);
export const active = (s: Data) =>
  s.passes.find((p) => !p.ended && p.end > s.now);
export const hour = (s: Data) => (14 + (s.now - s.epoch) / 3600000) % 24;
export function info(s: Data, l: ParkingLane) {
  const reports = recent(s, l.id);
  const session = active(s)?.lane === l.id;
  const check = s.passes.find((p) => p.lane === l.id);
  const last = Math.max(
    l.updated,
    reports[0]?.at || 0,
    check?.start || 0,
    l.sensor ? l.signal : 0,
  );
  const age = (s.now - last) / 60000;
  const signalAge = (s.now - l.signal) / 60000;
  const conflict =
    reports.some((r) => r.type === "Incorrect information") ||
    new Set(reports.map((r) => r.type)).size > 1;
  const sensor = l.sensor ? Math.max(0, 25 - signalAge * 3) : 0;
  const community = Math.min(12, reports.length * 7);
  const checkins = check && s.now - check.start < 900000 ? 6 : 0;
  const confidence = clamp(
    Math.round(
      64 + sensor + community + checkins - age * 1.8 - (conflict ? 18 : 0),
    ),
    99,
    0,
  );
  const issue = reports.find(
    (r) => r.type === "Road blocked" || r.type === "Parking restriction",
  );
  const status =
    l.status !== "Open"
      ? l.status
      : issue?.type ||
        (hour(s) < l.open || hour(s) >= l.close
          ? "Outside hours"
          : age >= 45
            ? "Stale data"
            : "Open");
  const occupied = clamp(l.occupied + l.pending + Number(session), l.capacity);
  const full = reports.find(
    (r) => r.type === "Lane full" || r.type === "Space available",
  );
  const count = full?.type === "Lane full" ? l.capacity : occupied;
  const layout = s.gates.some((g) => g.lane === l.id && g.verified)
    ? inventory(l, s.gates, active(s), count)
    : undefined;
  const available = layout
    ? Math.max(
        0,
        l.capacity - new Set([...layout.zones.keys(), ...layout.occupied]).size,
      )
    : l.capacity - count;
  const free = status === "Open" ? available : 0;
  const d = distance(l.p, l.area === s.dest.area ? s.dest.p : [0, 0], l.area);
  const source = l.sensor
    ? "Sensor"
    : reports.length
      ? "Community"
      : "Estimate";
  const color =
    status !== "Open"
      ? "#465b70"
      : !free
        ? "#b91c32"
        : free / l.capacity > 0.4
          ? "#007443"
          : "#a85600";
  const reason =
    status !== "Open"
      ? status
      : !free
        ? "Full"
        : !l.vehicles.includes(s.vehicle)
          ? "Vehicle incompatible"
          : "Eligible";
  const score =
    35 * clamp(1 - d / 800, 1) +
    (25 * free) / l.capacity +
    (20 * confidence) / 100 +
    10 * clamp(1 - l.fee / 50, 1) +
    10 * (1 - l.demand / 100);
  return {
    reason,
    layout,
    status,
    free,
    count,
    d,
    source,
    confidence,
    last,
    color,
    score,
    session,
    reports,
    sensor,
    community,
    checkins,
    conflict,
    age,
  };
}
export function laneBays(
  s: Data,
  l: ParkingLane,
  origin = 0,
  road = s.gates.find((g) => g.lane === l.id)?.road ?? 7.5,
) {
  const i = info(s, l);
  const layout = i.layout ?? inventory(l, s.gates, active(s), i.count);
  return {
    ...layout,
    available: i.free
      ? availableBays(l.capacity, layout.zones, layout.occupied, origin, road)
      : [],
  };
}
export function matches(s: Data, l: ParkingLane) {
  const f = s.filters,
    i = info(s, l);
  return (
    l.area === s.dest.area &&
    l.vehicles.includes(s.vehicle) &&
    (!f.accessible || l.accessible) &&
    (!f.confidence || i.confidence >= 85) &&
    (!f.available || i.free > 0) &&
    i.d <= f.max &&
    (f.access === "All" || (f.access === "Private") === !!l.listing) &&
    (f.cost === "All" || (f.cost === "Paid") === l.fee > 0)
  );
}
export function rank(s: Data) {
  return s.lanes
    .filter((l) => matches(s, l) && info(s, l).reason === "Eligible")
    .sort(
      (a, b) => info(s, b).score - info(s, a).score || a.id.localeCompare(b.id),
    );
}
export function metrics(s: Data, lanes = s.lanes): DashboardMetrics {
  const m = {
    capacity: 0,
    occupied: 0,
    free: 0,
    unavailable: 0,
    util: 0,
    sensors: 0,
  };
  for (const l of lanes) {
    const i = info(s, l);
    m.capacity += l.capacity;
    m.occupied += i.count;
    m.free += i.free;
    m.sensors += Number(l.sensor);
  }
  m.util = Math.round((100 * m.occupied) / (m.capacity || 1));
  m.unavailable = m.capacity - m.occupied - m.free;
  return m;
}
export function impact(c: SimulationScenario) {
  const capacity = Math.min(c.lanes * 12, c.capacity);
  const base = Math.min(Math.round(capacity * 0.32), c.demand);
  const main = c.demand - base;
  const moved = Math.min(
    capacity - base,
    Math.round(((main * c.adoption) / 100) * (0.5 + c.coverage / 200)),
  );
  const time = +Math.max(2, 12 - (20 * moved) / (main || 1)).toFixed(1);
  return {
    capacity,
    base,
    main,
    moved,
    time,
    after: main - moved,
    beforeUtil: Math.round((base * 100) / (capacity || 1)),
    afterUtil: Math.round(((base + moved) * 100) / (capacity || 1)),
  };
}
type State = Data & {
  patch: (x: Partial<Data>) => void;
  reset: () => void;
  tick: (now: number) => void;
  update: (id: string, x: Partial<ParkingLane>) => void;
  report: (id: string, type: CommunityReport["type"]) => string;
  gateAction: (action: GateAction) => string;
  book: (id: string, hours?: number) => string;
  end: () => void;
  extend: () => boolean;
  sensorAction: (id: string, action: Action) => string;
};
export const useGrid = create<State>()(
  persist(
    (set, get) => ({
      ...initial(0),
      patch: (x) => set(x),
      reset: () => set(initial(Date.now())),
      tick: (now) => {
        const s = get();
        if (!s.epoch) {
          set(initial(now));
          return;
        }
        const lanes = s.lanes.map((l) =>
          l.sensor && now - l.signal >= 180000 ? { ...l, signal: now } : l,
        );
        set({
          now,
          lanes,
          penalties: postDue(s, now),
          gates: escalateUnmatched(s.gates, active({ ...s, now })?.id),
          passes: s.passes.map((p) =>
            !p.ended && now >= p.end ? { ...p, ended: p.end } : p,
          ),
          reports: s.reports.filter((r) => now - r.at < 600000),
        });
      },
      update: (id, x) =>
        set((s) => ({
          lanes: s.lanes.map((l) => {
            if (l.id !== id) return l;
            const n = { ...l, ...x, updated: s.now };
            const cap = n.capacity - Number(active(s)?.lane === id);
            n.occupied = clamp(n.occupied, cap);
            n.pending = clamp(n.pending, cap - n.occupied);
            n.confirmed = clamp(n.confirmed, n.occupied);
            return n;
          }),
        })),
      report: (id, type) => {
        const s = get(),
          l = s.lanes.find((l) => l.id === id);
        if (!l) return "Lane not found";
        if (
          s.reports.some((r) => r.mine && r.lane === id && s.now - r.at < 60000)
        )
          return "Please wait one minute between reports.";
        const reports = [
          { lane: id, type, at: s.now, mine: true },
          ...s.reports,
        ];
        // A single observation cannot manufacture inventory. Require verification for counted-full lanes.
        set({ reports });
        return "";
      },
      gateAction: (action) => {
        const s = get(),
          { lane, slot } = action.gate;
        const l = s.lanes.find((l) => l.id === lane);
        if (
          !l ||
          !supportsGates(l) ||
          !Number.isInteger(slot) ||
          slot < 0 ||
          slot >= l.capacity
        )
          return "Select a public car bay.";
        const gates = s.gates.filter((g) => g.lane === lane);
        const g = gates.find((g) => g.slot === slot);
        if (action.type === "submit") {
          if (g) return "There is already a gate at this position.";
          const error = dimensionsError(action.gate);
          if (error) return error;
          if (gates.length && gates[0].road !== action.gate.road)
            return "Check the street width for this lane.";
          set({
            gates: [
              ...s.gates,
              { ...action.gate, verified: false, incident: undefined },
            ],
          });
          return "";
        }
        if (!g) return "Select a registered gate.";
        const incident = openCase(g);
        const save = (change: Partial<Gate>) => {
          set({
            gates: s.gates.map((q) => (q === g ? { ...g, ...change } : q)),
          });
          return "";
        };
        if (action.type === "remove") {
          if (incident) return "Verify clearance before removing this gate.";
          set({ gates: s.gates.filter((q) => q !== g) });
          return "";
        }
        if (action.type === "approve")
          return dimensionsError(g) || save({ verified: true });
        if (!g.verified) return "Operator verification is required.";
        const now = Math.max(s.now, Date.now());
        const pass = active({ ...s, now });
        if (action.type === "report") {
          if (incident) return "An access request is already open.";
          const zone = exclusions(g, l.capacity).get(action.bay);
          if (!zone || zone === "Emergency")
            return "Choose a bay on this gate’s exit path.";
          if (gates.some((q) => openCase(q)?.bay === action.bay))
            return "This obstruction is already being handled.";
          const match =
            pass?.lane === lane && pass.bay === action.bay
              ? pass.id
              : action.sample
                ? "sample"
                : null;
          return save({
            incident: {
              bay: action.bay,
              opened: now,
              penaltyId: match ? cryptoRandom() : undefined,
              match,
              stage: match ? "driver" : "operator",
            },
          });
        }
        if (!incident) return "No active obstruction.";
        if (action.type === "skip") {
          if (!action.id || incident.penaltyId !== action.id)
            return "Alert changed. Check the current gate.";
          const penalties = postDue(s, now, action.id);
          if (!penalties.some((f) => f.id === action.id))
            return "This alert needs operator review.";
          set({ penalties });
          return "";
        }
        // Catch up on deadlines even when the tab was suspended between ticks.
        const penalties = postDue(s, now);
        if (penalties !== s.penalties) set({ penalties });
        if (
          action.type === "verify" &&
          incident.match === pass?.id &&
          pass?.bay === incident.bay
        )
          return "Move or end the active pass before confirming access.";
        if (action.type === "verify")
          return save({
            incident: { ...incident, stage: "cleared", closed: now },
          });
        if (action.type === "escalate")
          return save({ incident: { ...incident, stage: "operator" } });
        if (action.type === "move") {
          if (
            incident.stage !== "driver" ||
            (incident.match !== "sample" && incident.match !== pass?.id)
          )
            return "This alert needs operator review.";
          const [nearest] = laneBays(s, l, incident.bay, g.road).available;
          if (nearest === undefined || nearest !== action.bay)
            return "Bay availability changed. Check the latest suggestion.";
          const moved: Incident = {
            ...incident,
            stage: "moved",
            target: nearest,
          };
          set({
            gates: s.gates.map((q) =>
              q === g ? { ...q, incident: moved } : q,
            ),
            passes: s.passes.map((p) =>
              p.id === incident.match ? { ...p, bay: nearest } : p,
            ),
          });
        }
        return "";
      },
      book: (id, hours = 1) => {
        const s = get(),
          l = s.lanes.find((l) => l.id === id);
        if (!l) return "Lane not found";
        if (active(s)) return "End your active session first.";
        const i = info(s, l);
        if (i.reason !== "Eligible") return i.reason;
        if (hours <= 0 || hour(s) + hours > l.close)
          return "Session would exceed permitted hours.";
        const pass = {
          id: "GG-" + cryptoRandom(),
          bay: supportsGates(l) ? laneBays(s, l).available[0] : undefined,
          lane: id,
          name: l.name,
          private: !!l.listing,
          fee: l.fee,
          start: s.now,
          end: s.now + hours * 3600000,
          vehicle: s.vehicle,
        };
        // Match an existing controlled-entry estimate to this session before adding it.
        set({
          passes: [pass, ...s.passes],
          lanes: s.lanes.map((q) =>
            q.id === id && q.pending ? { ...q, pending: q.pending - 1 } : q,
          ),
        });
        return "";
      },
      end: () =>
        set((s) => ({
          penalties: postDue(s, Math.max(s.now, Date.now())),
          gates: escalateUnmatched(s.gates),
          passes: s.passes.map((p) => (!p.ended ? { ...p, ended: s.now } : p)),
        })),
      extend: () => {
        const s = get(),
          p = active(s),
          l = s.lanes.find((l) => l.id === p?.lane);
        if (
          !l ||
          !p ||
          info(s, l).status !== "Open" ||
          (p.bay !== undefined && info(s, l).layout?.zones.has(p.bay)) ||
          hour(s) + (p.end - s.now) / 3600000 + 1 > l.close
        )
          return false;
        set({
          passes: s.passes.map((q) =>
            q.id === p.id ? { ...q, end: q.end + 3600000 } : q,
          ),
        });
        return true;
      },
      sensorAction: (id, action) => {
        const s = get(),
          lane = s.lanes.find((l) => l.id === id);
        if (!lane) return "Lane not found";
        let l = { ...lane };
        const i = info(s, l);
        if (
          !l.sensor &&
          ["Vehicle entered", "Vehicle exited", "Passed through"].includes(
            action,
          )
        )
          return "Sensor offline";
        const event: SensorEvent = { at: s.now, type: action, lane: id };
        switch (action) {
          case "Vehicle entered":
            l.entries++;
            if (l.controlled && i.free) l.pending++;
            break;
          case "Vehicle exited":
            l.exits++;
            if (l.controlled) {
              if (l.pending) l.pending--;
              else if (l.occupied) {
                l.occupied--;
                l.confirmed = Math.min(l.confirmed, l.occupied);
              }
            }
            break;
          case "Passed through":
            l.entries++;
            l.exits++;
            break;
          case "Confirm parked":
            if (l.pending) l.pending--;
            else if (!i.free) return "No available spaces";
            l.occupied++;
            l.confirmed++;
            break;
          case "Confirm departure":
            if (!l.occupied) return "No simulated vehicles to release";
            l.occupied--;
            if (l.confirmed) l.confirmed--;
            break;
          case "Peak hour":
            l.occupied += Math.max(0, i.free - 1);
            l.demand = 98;
            break;
          case "Switch mode":
            l.controlled = !l.controlled;
            l.occupied += l.pending;
            l.pending = 0;
            event.type = l.controlled ? "Controlled entry" : "Open street";
            break;
          case "Toggle sensor":
            l.sensor = !l.sensor;
            event.type = l.sensor ? "Sensor online" : "Sensor offline";
            break;
          case "Reset simulation": {
            const orig = createLanes(s.now).find((q) => q.id === id);
            l = {
              ...l,
              entries: 0,
              exits: 0,
              confirmed: 0,
              pending: 0,
              occupied: Math.min(
                l.capacity - Number(i.session),
                orig?.occupied ?? 0,
              ),
              demand: orig?.demand ?? 35,
              sensor: orig?.sensor ?? true,
              controlled: !!l.listing,
            };
            break;
          }
        }
        if (l.sensor) l.signal = s.now;
        if (
          ![
            "Toggle sensor",
            "Switch mode",
            "Passed through",
            "Vehicle entered",
            "Vehicle exited",
          ].includes(action) ||
          (l.controlled && l.sensor)
        )
          l.updated = s.now;
        set({
          lanes: s.lanes.map((q) => (q.id === id ? l : q)),
          events: [event, ...s.events].slice(0, 150),
        });
        return event.type;
      },
    }),
    {
      name: "galligrid-v1",
      version: 1,
      migrate: (raw) => {
        const saved = raw as Data;
        return { ...saved, lanes: alignLanes(saved.lanes) };
      },
      skipHydration: true,
      partialize: ({ now, ...data }) => ({
        ...data,
        now: Math.floor(now / 60000) * 60000,
      }),
      storage: createJSONStorage(() => ({
        getItem: (key) => {
          try {
            return window.localStorage.getItem(key);
          } catch {
            return null;
          }
        },
        setItem: (key, value) => {
          try {
            if (window.localStorage.getItem(key) !== value)
              window.localStorage.setItem(key, value);
          } catch {
            /* In-memory mode if browser storage is disabled. */
          }
        },
        removeItem: (key) => {
          try {
            window.localStorage.removeItem(key);
          } catch {}
        },
      })),
    },
  ),
);
function cryptoRandom() {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) =>
    v.toString(16).padStart(2, "0"),
  )
    .join("")
    .toUpperCase();
}
export function centerFor(l: ParkingLane) {
  return destinations[areas.indexOf(l.area)];
}
