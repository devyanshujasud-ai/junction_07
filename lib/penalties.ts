import { openCase, type Gate, type Incident } from "./gates";
import type { ParkingPass } from "./data";

export const graceMinutes = 5;
export const graceMs = graceMinutes * 60_000;
export const fineAmount = 500,
  compensation = 100;
export type Penalty = {
  id: string;
  lane: string;
  slot: number;
  bay: number;
  passId: string;
  opened: number;
  posted: number;
  skipped: boolean;
  operator: number;
  resident: number;
};
export const amount = (f: Penalty) => f.operator + f.resident;
export const timeLeft = (alert: Incident, now: number) =>
  Math.max(0, Math.ceil((alert.opened + graceMs - now) / 1000));

// A single receipt is the source of both credits and the pass debit.
// Older alerts with no ID were issued before the warning existed.
export function assess(
  gate: Gate,
  now: number,
  pass: ParkingPass | undefined,
  skip = false,
): Penalty | undefined {
  const alert = openCase(gate);
  if (
    !gate.verified ||
    !alert?.penaltyId ||
    !alert.match ||
    alert.stage !== "driver"
  )
    return;
  const deadline = alert.opened + graceMs;
  if (!skip && now < deadline) return;
  const posted = skip ? now : deadline;
  if (
    alert.match !== "sample" &&
    (!pass ||
      pass.id !== alert.match ||
      pass.lane !== gate.lane ||
      pass.bay !== alert.bay ||
      pass.start > alert.opened ||
      Math.min(pass.ended ?? pass.end, pass.end) <= posted)
  )
    return;
  return {
    id: alert.penaltyId,
    passId: alert.match === "sample" ? "DEMO-" + alert.penaltyId : alert.match,
    lane: gate.lane,
    slot: gate.slot,
    bay: alert.bay,
    opened: alert.opened,
    posted,
    skipped: skip,
    operator: fineAmount - compensation,
    resident: compensation,
  };
}

export function postDue(
  s: { gates: Gate[]; passes: ParkingPass[]; penalties: Penalty[] },
  now: number,
  skipId?: string,
) {
  let ledger = s.penalties;
  for (const g of s.gates) {
    const a = openCase(g);
    if (
      !a?.penaltyId ||
      a.stage !== "driver" ||
      ledger.some((f) => f.id === a.penaltyId)
    )
      continue;
    const receipt = assess(
      g,
      now,
      s.passes.find((p) => p.id === a.match),
      a.penaltyId === skipId,
    );
    if (receipt) ledger = [receipt, ...ledger];
  }
  return ledger;
}
