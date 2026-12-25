"use client";
import { useState } from "react";
import Link from "next/link";
import {
  AlarmClock,
  ArrowLeft,
  BellRing,
  ChevronRight,
  FastForward,
  House,
  Landmark,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  amount,
  assess,
  compensation,
  fineAmount,
  graceMinutes,
  timeLeft,
  type Penalty,
} from "@/lib/penalties";
import { bayName, exclusions, type Gate, type Incident } from "@/lib/gates";
import { useGrid } from "@/lib/store";
import GatePlan from "./GatePlan";
import "./penalty.css";

export function Warning({
  alert,
  now,
  skip,
}: {
  alert: Incident;
  now: number;
  skip?: () => void;
}) {
  const seconds = timeLeft(alert, Math.max(now, alert.opened));
  return (
    <div className="gpTimer">
      <div>
        <AlarmClock size={17} /> Time to relocate{" "}
        <strong>
          {String(Math.floor(seconds / 60)).padStart(2, "0")}:
          {String(seconds % 60).padStart(2, "0")}
        </strong>
      </div>
      <progress
        max={graceMinutes * 60}
        value={seconds}
        aria-label="Time remaining to move"
      />
      <p>
        Move within {graceMinutes} minutes to avoid a ₹{fineAmount} fine on this
        pass.
      </p>
      {skip && (
        <button type="button" onClick={skip}>
          <FastForward size={15} />
          Simulate ignored alert · Skip timer
        </button>
      )}
    </div>
  );
}
export function Split({
  receipt,
  link = false,
}: {
  receipt: Penalty;
  link?: boolean;
}) {
  return (
    <section className="gpReceipt" role="status">
      <div className="gpCharge">
        <ReceiptText size={20} />
        <span>Fine added to pass</span>
        <strong>₹{amount(receipt)}</strong>
      </div>
      <div className="gpMeter" aria-hidden>
        <i
          style={{ width: (receipt.operator / amount(receipt)) * 100 + "%" }}
        />
      </div>
      <div className="gpCredit">
        <Landmark size={16} />
        Municipal operator <b>+₹{receipt.operator}</b>
      </div>
      <div className="gpCredit">
        <House size={16} />
        Resident · G-{bayName(receipt.slot)} <b>+₹{receipt.resident}</b>
      </div>
      {link ? (
        <Link href={"/pass?id=" + receipt.passId}>
          View pass {receipt.passId} <ChevronRight size={15} />
        </Link>
      ) : (
        <small>
          {receipt.skipped ? "Timer skipped · " : ""}Simulated credits · No
          money transferred
        </small>
      )}
    </section>
  );
}
export function GateLedger({ gate, role }: { gate: Gate; role: string }) {
  const s = useGrid();
  const ledger = s.penalties.filter(
    (f) =>
      role === "Operator" || (f.lane === gate.lane && f.slot === gate.slot),
  );
  if (!ledger.length || role === "Driver") return null;
  const municipality = role === "Operator";
  return (
    <section className="gsCard gpLedger">
      <div className="gsRow">
        <h2>
          {municipality
            ? "Municipal credits · All lanes"
            : "Resident credits · G-" + bayName(gate.slot)}
        </h2>
        <strong>
          ₹
          {ledger.reduce(
            (sum, f) => sum + (municipality ? f.operator : f.resident),
            0,
          )}
        </strong>
      </div>
      <p>
        Demo ledger · Each ₹{fineAmount} penalty credits ₹
        {fineAmount - compensation} to the operator and ₹{compensation} to the
        affected gate.
      </p>
      {ledger.map((f) => (
        <div key={f.id} className="gpItem">
          <span>
            {s.lanes.find((l) => l.id === f.lane)?.name} · G-{bayName(f.slot)}
            <small>
              {new Date(f.posted).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              IST · {f.skipped ? "Timer skipped" : "Alert expired"}
            </small>
          </span>
          {municipality && (
            <Link href={"/pass?id=" + f.passId}>Pass {f.passId}</Link>
          )}
          <b>+₹{municipality ? f.operator : f.resident}</b>
        </div>
      ))}
    </section>
  );
}

const example: Gate = {
  lane: "01",
  slot: 8,
  width: 3.5,
  road: 7.5,
  turn: 1,
  car: "Sedan",
  verified: true,
};
const zones = exclusions(example, 20);
const nearby = 10;
const parked = [0, 1, 2, 3, 4, 5, 6, 7];

// Isolated presentation: share the live assessment rule but never alter saved
// parking sessions, gate complaints or credits while replaying the example.
export function PenaltyDemo() {
  const now = useGrid((s) => s.now);
  const [alert, setAlert] = useState<Incident>();
  const [posted, setPosted] = useState<Penalty>();
  const moved = alert?.stage === "moved";
  const gate = { ...example, incident: alert };
  const receipt = posted ?? assess(gate, now, undefined);
  const fine = receipt ? amount(receipt) : 0;
  function reset() {
    setAlert(undefined);
    setPosted(undefined);
  }
  const step = moved
    ? "Access restored"
    : receipt
      ? "Fine posted"
      : alert
        ? "Driver notified"
        : "Gate blocked";
  return (
    <main className="page gs gpDemo">
      <div className="gsRow gsHeading">
        <div className="gsTitle">
          <span>
            <ShieldCheck size={30} />
          </span>
          <div>
            <div className="gsKicker">GateShield / Interactive demo</div>
            <h1>Blocked gate penalty</h1>
          </div>
        </div>
        <Link href="/gates" className="gsText">
          <ArrowLeft size={16} />
          Back to GateShield
        </Link>
      </div>
      <div className="gpSteps">
        {[
          "Gate blocked",
          "Driver notified",
          receipt ? "Fine posted" : "Grace period",
          "Access restored",
        ].map((label, n) => (
          <span
            key={n}
            className={
              n <= (moved ? 3 : receipt ? 2 : alert ? 1 : 0) ? "passed" : ""
            }
          >
            {n + 1}. {label}
          </span>
        ))}
      </div>
      <div className="gsGrid">
        <div className="gsLeft">
          <GatePlan
            gate={example}
            gates={[example]}
            capacity={20}
            zones={zones}
            occupied={new Set(moved ? [...parked, nearby] : parked)}
            blocked={moved ? undefined : 8}
            target={alert ? nearby : undefined}
            showGate
          />
          <div className="gsCard gpPass">
            <div>
              <span className="gsKicker">Sample parking pass · DEMO-A05</span>
              <h2>Variety Square Lane</h2>
              <p>Car · Bay {moved ? "A06" : "A05"} · 1 hour</p>
            </div>
            <div>
              <span>Parking ₹0 + fine ₹{fine}</span>
              <strong>Total ₹{fine}</strong>
            </div>
          </div>
        </div>
        <section className="gsCard gsPanel">
          <div className="gsRow">
            <span className="gsKicker">Gate G-A05</span>
            <span className={"gsBadge" + (moved ? "" : " gsAmber")}>
              {step}
            </span>
          </div>
          {!alert ? (
            <>
              <h2>A car is blocking the exit</h2>
              <p>
                The resident reports the red car in A05. Its registered driver
                can move to A06, just 5.6 m away.
              </p>
              <button
                className="gsPrimary"
                onClick={() =>
                  setAlert({
                    bay: 8,
                    opened: now,
                    stage: "driver",
                    match: "sample",
                    penaltyId: "A05",
                  })
                }
              >
                <BellRing size={16} />
                Notify driver
              </button>
              <p>
                Try both outcomes. A timely move costs ₹0. Ignoring the alert
                for {graceMinutes} minutes adds ₹{fineAmount} to the parking
                pass.
              </p>
            </>
          ) : (
            <>
              <h2>
                {moved
                  ? receipt
                    ? "Gate clear · Fine retained"
                    : "Gate clear · No fine"
                  : receipt
                    ? "The driver missed the deadline"
                    : "Move to A06 or ignore the alert"}
              </h2>
              {receipt ? (
                <Split receipt={receipt} />
              ) : moved ? (
                <div className="gsNote">
                  The driver moved in time. No penalty or credits were issued.
                </div>
              ) : (
                <Warning
                  alert={alert}
                  now={now}
                  skip={() => setPosted(assess(gate, now, undefined, true))}
                />
              )}
              {!moved && (
                <>
                  {receipt && (
                    <p>
                      The fine stays on the pass. The car still needs to move
                      before the resident can exit.
                    </p>
                  )}
                  <button
                    className="gsPrimary"
                    onClick={() => {
                      setPosted(receipt);
                      setAlert({ ...alert, stage: "moved", target: nearby });
                    }}
                  >
                    Move car to A06
                  </button>
                </>
              )}
              <button className="gsText" onClick={reset}>
                <RotateCcw size={16} />
                Replay demo
              </button>
            </>
          )}
        </section>
      </div>
      <p className="gsFoot">
        Illustrative rule only. This practice run uses a sample pass and leaves
        your saved gates, passes and balances unchanged.
      </p>
    </main>
  );
}
