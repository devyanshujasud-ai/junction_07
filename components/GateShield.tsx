"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CarFront,
  Check,
  CircleCheck,
  House,
  MapPin,
  MoveRight,
  Plus,
  ShieldCheck,
  TriangleAlert,
  Undo2,
  UserRoundCheck,
} from "lucide-react";
import { useGrid, active, info, laneBays } from "@/lib/store";
import { clock, distance } from "@/lib/data";
import {
  bayDistance,
  bayName,
  cars,
  dimensionsError,
  exclusions,
  gateName,
  openCase,
  protection,
  supportsGates,
  type Gate,
  type GateAction,
} from "@/lib/gates";
import { GateLedger, PenaltyDemo, Split, Warning } from "./GatePenalty";
import GatePlan from "./GatePlan";
import "./gates.css";

const roles = ["Resident", "Operator", "Driver"] as const;
type Role = (typeof roles)[number];

function draftFor(lane: string, slot: number, road = 7.5): Gate {
  return {
    lane,
    slot,
    width: 3.5,
    road,
    car: "Sedan",
    turn: 1,
    verified: false,
  };
}
function status(g: Gate) {
  if (!g.verified) return "Pending review";
  if (!g.incident) return "Protected";
  return {
    driver: "Driver alerted",
    operator: "Operator review",
    moved: "Check clearance",
    cleared: "Access restored",
  }[g.incident.stage];
}

export default function GateShield() {
  const query = useSearchParams();
  if (query.get("demo") === "penalty") return <PenaltyDemo />;
  return <Workspace key={query.toString()} query={query} />;
}
function Workspace({ query }: { query: ReturnType<typeof useSearchParams> }) {
  const s = useGrid();
  const lanes = s.lanes.filter(supportsGates);
  const [role, setRole] = useState<Role>(
    () => roles.find((r) => r === query.get("role")) ?? "Resident",
  );
  const [draft, setDraft] = useState<Gate>(() => {
    const lane =
      lanes.find((l) => l.id === query.get("lane")) ??
      lanes.find(
        (l) => l.id === s.gates.find((g) => openCase(g) || !g.verified)?.lane,
      ) ??
      lanes.find((l) => l.id === s.gates[0]?.lane) ??
      lanes[0];
    const saved = s.gates.filter((g) => g.lane === lane.id);
    return (
      saved.find((g) => String(g.slot) === query.get("slot")) ??
      saved.find((g) => openCase(g)) ??
      saved[0] ??
      draftFor(lane.id, Math.min(8, lane.capacity - 1))
    );
  });
  const [notice, setNotice] = useState("");
  const [sample, setSample] = useState(false);
  const [obstruction, setObstruction] = useState<number>();
  const [confirm, setConfirm] = useState<"remove" | "clear" | "approve">();
  const lane = lanes.find((l) => l.id === draft.lane) ?? lanes[0];
  const records = s.gates.filter((g) => g.lane === lane.id);
  const record = records.find((g) => g.slot === draft.slot);
  const gate = record ?? draft;
  const issue = openCase(gate);
  const receipt = s.penalties.find((f) => f.id === gate.incident?.penaltyId);
  const pass = active(s);
  const own = pass?.lane === lane.id ? pass.bay : undefined;
  const i = info(s, lane);
  const { zones, occupied, available } = laneBays(
    s,
    lane,
    issue?.bay ?? gate.slot,
    gate.road,
  );
  const showGate = role === "Resident" || !!record;
  const focus = exclusions(gate, lane.capacity);
  const preview =
    gate.verified || !showGate
      ? zones
      : protection([...s.gates, { ...gate, verified: true }], lane);
  const affected = [...focus.keys()].filter(
    (n) => focus.get(n) !== "Emergency",
  );
  const selected =
    obstruction ??
    (own !== undefined && affected.includes(own) ? own : gate.slot);
  const matched = selected === own;
  const problem = dimensionsError(gate);
  const slots = Array.from({ length: lane.capacity }, (_, n) => n);
  const nextSlot = slots.find((n) => !records.some((g) => g.slot === n));
  const request = issue?.stage === "driver";
  const driverKnown =
    issue?.match === "sample" || (!!issue?.match && issue.match === pass?.id);
  const target = request && driverKnown ? available[0] : undefined;
  const pending = s.gates.filter(
    (g) => !g.verified || openCase(g)?.stage === "operator",
  ).length;
  const alerts = s.gates.filter((g) => openCase(g)?.stage === "driver").length;
  const nextLane = (() => {
    if (!request || target !== undefined) return;
    const vehicle =
      issue?.match === "sample" ? "Car" : (pass?.vehicle ?? "Car");
    return lanes
      .filter(
        (l) =>
          l.id !== lane.id &&
          l.area === lane.area &&
          l.vehicles.includes(vehicle) &&
          info({ ...s, vehicle }, l).reason === "Eligible",
      )
      .map((l) => ({ l, d: distance(lane.p, l.p, lane.area) }))
      .sort((a, b) => a.d - b.d)[0];
  })();
  function changeRole(r: Role) {
    setRole(r);
    setNotice("");
    setConfirm(undefined);
  }
  function select(id: string, slot?: number, r: Role = "Resident") {
    const list = s.gates.filter((g) => g.lane === id);
    const item =
      slot === undefined
        ? (list.find((g) => openCase(g)) ?? list[0])
        : list.find((g) => g.slot === slot);
    const l = lanes.find((q) => q.id === id)!;
    setDraft(
      item ?? draftFor(id, slot ?? Math.min(8, l.capacity - 1), list[0]?.road),
    );
    setObstruction(undefined);
    setSample(false);
    changeRole(r);
  }
  function act(action: GateAction, message: string, r: Role = role) {
    const error = s.gateAction(action);
    if (error) {
      setNotice(error);
      return;
    }
    if (action.type === "remove") {
      setDraft(
        draftFor(lane.id, gate.slot, records.find((q) => q !== record)?.road),
      );
      setSample(false);
      setObstruction(undefined);
    }
    if (action.type === "verify") {
      setSample(false);
      setObstruction(undefined);
    }
    changeRole(r);
    setNotice(message);
  }
  function confirmAction(kind: "approve" | "remove" | "clear", label: string) {
    if (
      kind === "clear" &&
      issue?.match === pass?.id &&
      issue &&
      issue.bay === own
    )
      return (
        <small>
          The local pass is still at this bay. Move the vehicle and update or
          end the pass before confirming.
        </small>
      );
    if (confirm !== kind)
      return (
        <button
          className={kind === "remove" ? "gsText" : "gsPrimary"}
          onClick={() => setConfirm(kind)}
        >
          {label}
        </button>
      );
    return (
      <div className="gsConfirm">
        <p>
          {kind === "approve"
            ? "Confirm you checked the gate, street width and turning path in this simulation."
            : kind === "clear"
              ? "Confirm the vehicle is gone and the resident can enter and exit. This closes the request."
              : "Remove this record and its exclusions? Other verified gates stay protected."}
        </p>
        <div className="gsRow">
          <button className="gsText" onClick={() => setConfirm(undefined)}>
            Cancel
          </button>
          <button
            className="gsPrimary"
            onClick={() =>
              act(
                { type: kind === "clear" ? "verify" : kind, gate },
                kind === "approve"
                  ? "Gate verified. Parking suggestions updated."
                  : kind === "clear"
                    ? "Clearance verified. Gate protection stays on."
                    : "Gate record removed.",
                "Resident",
              )
            }
          >
            {kind === "approve"
              ? "Confirm approval"
              : kind === "clear"
                ? "Confirm clear"
                : "Confirm removal"}
          </button>
        </div>
      </div>
    );
  }
  const driverView = role === "Driver";
  const pathWarning = own !== undefined && zones.has(own);
  const showBlocked = issue
    ? issue.stage !== "moved"
      ? issue.bay
      : undefined
    : gate.verified && (matched || sample)
      ? selected
      : undefined;
  const blockedCount = [...focus.values()].filter(
    (v) => v === "Turning",
  ).length;
  const suggested =
    i.reason === "Eligible"
      ? available.find((n) => !preview.has(n))
      : undefined;
  const planGate = problem
    ? {
        ...gate,
        width: Math.max(2.6, Math.min(6, gate.width)),
        road: Math.max(6, Math.min(12, gate.road)),
      }
    : gate;
  function mark(n: number) {
    if (!record && !records.some((g) => g.slot === n)) {
      setDraft({ ...draft, slot: n });
      setNotice("");
      changeRole("Resident");
    } else select(lane.id, n);
  }
  return (
    <main className="page gs">
      <div className="gsRow gsHeading">
        <div className="gsTitle">
          <span>
            <ShieldCheck size={30} />
          </span>
          <div>
            <div className="gsKicker">GalliGrid / Residential access</div>
            <h1>GateShield</h1>
          </div>
        </div>
        <label className="gsLane">
          <MapPin size={18} />
          <select
            aria-label="Public parking lane"
            value={lane.id}
            onChange={(e) => select(e.target.value, undefined, role)}
          >
            {lanes.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} · {l.area}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="gsRow gsBar">
        <div role="group" aria-label="Demo role" className="gsRoles">
          {roles.map((r, n) => {
            const Icon = [House, UserRoundCheck, CarFront][n];
            const count = [0, pending, alerts][n];
            return (
              <button
                key={r}
                aria-pressed={role === r}
                onClick={() => {
                  const ticket = s.gates.find((q) =>
                    r === "Operator"
                      ? !q.verified || openCase(q)?.stage === "operator"
                      : r === "Driver" && openCase(q)?.stage === "driver",
                  );
                  if (
                    ticket &&
                    !(r === "Operator" && record) &&
                    !(r === "Driver" && request)
                  )
                    select(ticket.lane, ticket.slot, r);
                  else changeRole(r);
                }}
              >
                <Icon size={16} />
                {r}
                {count > 0 && <b>{count}</b>}
              </button>
            );
          })}
        </div>
        <Link className="gpTry" href="/gates?demo=penalty">
          ₹500 penalty demo <ArrowRight size={15} />
        </Link>
        <small>Demo roles &amp; alerts work in this browser only.</small>
      </div>

      <div className="gsGrid">
        <div className="gsLeft">
          <GatePlan
            key={[lane.id, gate.slot, gate.road, gate.car, gate.turn].join("-")}
            gate={planGate}
            showGate={showGate}
            gates={records}
            capacity={lane.capacity}
            zones={preview}
            occupied={occupied}
            onSelect={mark}
            blocked={showBlocked}
            target={
              target ??
              issue?.target ??
              (driverView && own === undefined ? suggested : undefined)
            }
            own={own}
          />
          <section className="gsCard gsImpact">
            <div className="gsNumbers">
              <div>
                <span>Marked bays</span>
                <strong>{lane.capacity}</strong>
              </div>
              <div>
                <span>
                  {gate.verified || !showGate ? "Protected" : "If approved"}
                </span>
                <strong>
                  {preview.size} <small>excluded</small>
                </strong>
              </div>
              <div>
                <span>Available now</span>
                <strong>{i.free}</strong>
              </div>
            </div>
            <p>
              <ShieldCheck size={18} />
              <span>
                {i.status !== "Open" && <b>{i.status} · </b>}
                {showGate ? (
                  <>
                    {gateName(gate)} needs {affected.length - blockedCount}{" "}
                    entrance{" "}
                    {affected.length - blockedCount === 1 ? "bay" : "bays"} and{" "}
                    {blockedCount} turning {blockedCount === 1 ? "bay" : "bays"}{" "}
                    clear.{" "}
                    {gate.road < 7.5
                      ? "Side B stays clear for a 3.5 m emergency route. "
                      : ""}
                    {!gate.verified
                      ? "Preview only. Availability changes after approval."
                      : ""}
                  </>
                ) : (
                  "Only approved gates change parking availability. Choose a bay to mark an entrance."
                )}
              </span>
            </p>
          </section>
        </div>
        <section className="gsCard gsPanel">
          <div className="gsRow">
            <span className="gsKicker">
              {role} · {gateName(gate)}
            </span>
            {record && (
              <span
                className={
                  issue || !gate.verified ? "gsBadge gsAmber" : "gsBadge"
                }
              >
                {status(gate)}
              </span>
            )}
            {record && nextSlot !== undefined && !driverView && (
              <button
                className="gsText"
                onClick={() => select(lane.id, nextSlot)}
              >
                <Plus size={15} />
                New
              </button>
            )}
          </div>
          {notice && (
            <div className="gsNote" role="status">
              {notice}
            </div>
          )}
          {!record && role === "Resident" && (
            <>
              <h2>Mark your entrance</h2>
              <p>
                Tap a numbered bay beside your gate or choose its position
                below.
              </p>
              <label>
                Gate position
                <select
                  value={gate.slot}
                  onChange={(e) => mark(+e.target.value)}
                >
                  {slots.map((n) => (
                    <option key={n} value={n}>
                      {bayName(n)} · {n % 2 ? "Lower" : "Upper"} curb{" "}
                      {records.some((g) => g.slot === n) ? "· Registered" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <div className="gsPair">
                <label>
                  Gate width (m)
                  <input
                    type="number"
                    min="2.6"
                    max="6"
                    step="0.1"
                    value={gate.width || ""}
                    onChange={(e) =>
                      setDraft({ ...gate, width: +e.target.value })
                    }
                  />
                </label>
                <label>
                  Street width (m)
                  <input
                    type="number"
                    min="6"
                    max="12"
                    step="0.1"
                    disabled={records.length > 0}
                    value={gate.road || ""}
                    onChange={(e) =>
                      setDraft({ ...gate, road: +e.target.value })
                    }
                  />
                </label>
                <label>
                  Resident vehicle
                  <select
                    value={gate.car}
                    onChange={(e) =>
                      setDraft({ ...gate, car: e.target.value as Gate["car"] })
                    }
                  >
                    {Object.keys(cars).map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Exit toward
                  <select
                    value={gate.turn}
                    onChange={(e) =>
                      setDraft({
                        ...gate,
                        turn: e.target.value === "1" ? 1 : -1,
                      })
                    }
                  >
                    <option value="1">Right on plan</option>
                    <option value="-1">Left on plan</option>
                  </select>
                </label>
              </div>
              <small>
                Turning radius {cars[gate.car].radius} m · 15 cm vehicle margin.{" "}
                {records.length > 0
                  ? "Street width is shared by all gates here."
                  : ""}
              </small>
              {problem && (
                <p role="alert" className="gsWarning">
                  {problem}
                </p>
              )}
              <button
                className="gsPrimary"
                disabled={!!problem}
                onClick={() =>
                  act(
                    { type: "submit", gate },
                    "Request saved. Review it in the operator role.",
                  )
                }
              >
                Submit for review <ArrowRight size={17} />
              </button>
            </>
          )}
          {record && (
            <>
              <h2>
                {driverView
                  ? request
                    ? "Please move your vehicle"
                    : "Parking guidance"
                  : !gate.verified
                    ? "Gate verification"
                    : issue
                      ? "Blocked entrance"
                      : "Gate access"}
              </h2>
              <p>
                {gate.width} m entrance · {gate.car} · {cars[gate.car].radius} m
                radius · exits {gate.turn === 1 ? "right" : "left"} on plan
              </p>
              <div className="gsChips">
                {affected.map((n) => (
                  <span
                    key={n}
                    className={focus.get(n) === "Entrance" ? "gsRed" : ""}
                  >
                    {bayName(n)} · {focus.get(n)}
                  </span>
                ))}
              </div>
              {issue && (
                <div className="gsWarning">
                  <BellRing size={17} />
                  <span>
                    {bayName(issue.bay)} · {clock(issue.opened)} IST
                    <br />
                    {issue.stage === "moved"
                      ? "Move reported to " +
                        bayName(issue.target!) +
                        ". Check the gate before closing."
                      : issue.stage === "operator"
                        ? "Operator follow-up required. No external message was sent."
                        : !driverKnown
                          ? "Pass inactive. Escalate to the operator."
                          : issue.match === "sample"
                            ? "Alert sent to the sample driver in this demo."
                            : "Your local pass has a gate alert."}
                  </span>
                </div>
              )}
              {receipt ? (
                <Split receipt={receipt} link />
              ) : request && issue.penaltyId && driverKnown ? (
                <Warning
                  alert={issue}
                  now={s.now}
                  skip={
                    driverView
                      ? () =>
                          act(
                            { type: "skip", gate, id: issue.penaltyId! },
                            "Deadline skipped for this alert only. The gate still needs clearing.",
                          )
                      : undefined
                  }
                />
              ) : issue?.stage === "moved" && issue.penaltyId ? (
                <div className="gsNote">Moved in time · No fine</div>
              ) : null}
              {role === "Operator" && (
                <>
                  {!gate.verified ? (
                    <>
                      {confirmAction("approve", "Approve gate")}
                      <button
                        className="gsText"
                        onClick={() =>
                          act(
                            { type: "remove", gate },
                            "Request declined. No bays were removed.",
                            "Resident",
                          )
                        }
                      >
                        Decline request
                      </button>
                    </>
                  ) : issue ? (
                    <>
                      <p>
                        Check the reported bay and contact the responsible
                        parking staff if access is still blocked. This case
                        stays open until verified.
                      </p>
                      {confirmAction("clear", "Verify clearance")}
                    </>
                  ) : (
                    <>
                      <p>
                        Gate protection is active in recommendations and
                        check-in.
                      </p>
                      {confirmAction("remove", "Remove protection")}
                    </>
                  )}
                </>
              )}
              {role === "Resident" &&
                (!gate.verified ? (
                  <button
                    className="gsPrimary"
                    onClick={() => changeRole("Operator")}
                  >
                    Review as operator <ArrowRight size={16} />
                  </button>
                ) : issue ? (
                  <>
                    {issue.stage === "driver" && driverKnown && (
                      <button
                        className="gsPrimary"
                        onClick={() => changeRole("Driver")}
                      >
                        View driver alert <ArrowRight size={16} />
                      </button>
                    )}
                    {issue.stage === "operator" ? (
                      <button
                        className="gsPrimary"
                        onClick={() => changeRole("Operator")}
                      >
                        Review as operator <ArrowRight size={16} />
                      </button>
                    ) : (
                      <>
                        {confirmAction("clear", "Verify clearance")}
                        <button
                          className="gsText"
                          onClick={() =>
                            act(
                              { type: "escalate", gate },
                              "Sent to the operator queue.",
                            )
                          }
                        >
                          Still blocked? Escalate
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {gate.incident?.closed && (
                      <div className="gsNote">
                        <CircleCheck size={16} />
                        Cleared at {clock(gate.incident.closed)} IST
                      </div>
                    )}
                    <label>
                      Obstructed bay
                      <select
                        value={selected}
                        onChange={(e) => {
                          setObstruction(+e.target.value);
                          setSample(false);
                          setNotice("");
                        }}
                      >
                        {affected.map((n) => (
                          <option value={n} key={n}>
                            {bayName(n)} · {focus.get(n)}
                            {n === own ? " · Active pass" : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    {matched ? (
                      <p>Matched to the active pass on this device.</p>
                    ) : (
                      <label className="gsCheck">
                        <input
                          type="checkbox"
                          checked={sample}
                          onChange={(e) => setSample(e.target.checked)}
                        />
                        Simulate a registered driver
                      </label>
                    )}
                    <button
                      className="gsPrimary"
                      onClick={() =>
                        act(
                          { type: "report", gate, bay: selected, sample },
                          matched || sample
                            ? "Driver alert created."
                            : "Unknown vehicle sent to the operator queue.",
                        )
                      }
                    >
                      <BellRing size={16} />
                      Unblock my gate
                    </button>
                    <small>
                      Unidentified cars go to the demo operator. If there’s
                      immediate danger, contact local emergency services.
                    </small>
                  </>
                ))}
            </>
          )}
          {!record && role === "Operator" && (
            <>
              <h2>No gate selected</h2>
              <p>
                Select a submitted gate from the records below, or mark a new
                entrance as a resident.
              </p>
              <button
                className="gsPrimary"
                onClick={() => changeRole("Resident")}
              >
                Mark entrance
              </button>
            </>
          )}
          {driverView && (
            <>
              {!record && <h2>Parking guidance</h2>}
              {request && driverKnown && target !== undefined ? (
                <>
                  <div className="gsDestination">
                    <span>Nearest available bay</span>
                    <strong>
                      {bayName(issue.bay)} <MoveRight /> {bayName(target)}
                    </strong>
                    <span>
                      About {bayDistance(issue.bay, target, gate.road)} m away ·
                      same street
                    </span>
                  </div>
                  <p>Check signs and move first. Keep every entrance clear.</p>
                  <button
                    className="gsPrimary"
                    onClick={() =>
                      act(
                        { type: "move", gate, bay: target },
                        "Move recorded. Awaiting an access check.",
                      )
                    }
                  >
                    <Check size={17} />I moved to {bayName(target)}
                  </button>
                </>
              ) : request ? (
                <>
                  <p>
                    {driverKnown
                      ? "No eligible bay on this street. Leave the gate clear and check another lane."
                      : "This pass has expired or ended."}
                  </p>
                  {nextLane && (
                    <Link className="gsText" href={"/lane/" + nextLane.l.id}>
                      Check {nextLane.l.name} <ArrowUpRight size={15} />
                    </Link>
                  )}
                  <button
                    className="gsPrimary"
                    onClick={() =>
                      act(
                        { type: "escalate", gate },
                        "Sent to the demo operator.",
                      )
                    }
                  >
                    Ask operator for help
                  </button>
                </>
              ) : issue?.stage === "moved" ? (
                <button
                  className="gsPrimary"
                  onClick={() => changeRole("Resident")}
                >
                  Return to resident <ArrowRight size={16} />
                </button>
              ) : (
                <>
                  {pathWarning ? (
                    <p className="gsWarning">
                      Your assigned bay is now protected. Leave the exit clear.
                    </p>
                  ) : own !== undefined ? (
                    <p>Your current pass shows {bayName(own)}.</p>
                  ) : null}
                  <p>
                    {suggested !== undefined
                      ? "Suggested bay " +
                        bayName(suggested) +
                        " near this entrance. Check markings before parking."
                      : i.reason + " · Check the parking map for alternatives."}
                  </p>
                  <Link className="gsPrimary" href={"/lane/" + lane.id}>
                    View lane <ArrowRight size={16} />
                  </Link>
                </>
              )}
            </>
          )}
          {record && role !== "Resident" && issue?.stage !== "moved" && (
            <button className="gsText" onClick={() => changeRole("Resident")}>
              <Undo2 size={15} />
              Resident view
            </button>
          )}
        </section>
      </div>
      <GateLedger gate={gate} role={role} />
      <section className="gsCard gsRecords">
        <div className="gsRow">
          <h2>
            Gate records <small>· All lanes</small>
          </h2>
          <Link className="gsText" href={"/lane/" + lane.id}>
            Lane details <ArrowUpRight size={15} />
          </Link>
        </div>
        {!s.gates.length ? (
          <p>Submitted entrances and access requests will appear here.</p>
        ) : (
          s.gates.map((g) => (
            <button
              key={g.lane + "-" + g.slot}
              onClick={() => {
                select(g.lane, g.slot, role);
                window.scrollTo(0, 0);
              }}
            >
              <ShieldCheck size={18} />
              <b>{gateName(g)}</b>
              <span>{lanes.find((l) => l.id === g.lane)?.name}</span>
              <strong>{status(g)}</strong>
              <ArrowRight size={16} />
            </button>
          ))
        )}
      </section>
      <div className="gsFoot">
        <TriangleAlert size={16} />
        <span>
          Simulation only. Public car lanes with fixed parking sides use a
          schematic layout and estimated occupancy. The turn models one vehicle
          and direction. Verify actual road markings and clearance on site. No
          live enforcement or external notifications.
        </span>
      </div>
    </main>
  );
}
