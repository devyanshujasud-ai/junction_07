import test from "node:test";
import assert from "node:assert/strict";
import { active, info, laneBays, rank, useGrid } from "../lib/store";
import {
  bayName,
  dimensionsError,
  exclusions,
  openCase,
  type Gate,
  type GateAction,
} from "../lib/gates";

const state = useGrid.getState;
const gate: Gate = {
  lane: "01",
  slot: 8,
  width: 3.5,
  road: 7.5,
  car: "Sedan",
  turn: 1,
  verified: false,
};
const lane = () => state().lanes[0];
const available = () => info(state(), lane()).free;
const act = (a: GateAction) => state().gateAction(a);
function approve(g = gate) {
  assert.equal(act({ type: "submit", gate: g }), "");
  assert.equal(act({ type: "approve", gate: g }), "");
}
test.beforeEach(() => state().reset());
test("swept car body covers opposite bays, mirrors the turn, and preserves an emergency corridor", () => {
  assert.deepEqual(
    [...exclusions(gate, 20)],
    [
      [8, "Entrance"],
      [9, "Turning"],
      [11, "Turning"],
    ],
  );
  assert.equal(exclusions({ ...gate, turn: -1 }, 20).get(7), "Turning");
  assert.equal(exclusions({ ...gate, slot: 9 }, 20).get(8), "Turning");
  assert.equal(exclusions({ ...gate, width: 5 }, 20).get(6), "Entrance");
  assert.equal(exclusions({ ...gate, road: 9 }, 20).size, 1);
  assert.equal(exclusions({ ...gate, road: 7 }, 20).get(1), "Emergency");
  assert(dimensionsError({ ...gate, road: 6, car: "SUV" }));
  assert(dimensionsError({ ...gate, width: 0 }));
});
test("verification controls inventory, overlapping exclusions count once, and unavailable lanes cannot be booked", () => {
  assert.equal(available(), 12);
  assert.equal(act({ type: "submit", gate }), "");
  assert.equal(available(), 12);
  assert(act({ type: "submit", gate }));
  assert(act({ type: "report", gate, bay: 8, sample: true }));
  assert.equal(act({ type: "approve", gate }), "");
  assert.equal(available(), 9);
  approve({ ...gate, slot: 10 });
  assert.equal(available(), 7);
  assert.equal(laneBays(state(), lane()).available.length, 7);
  state().update("01", { occupied: 15 });
  assert.equal(available(), 0);
  assert(!rank(state()).some((l) => l.id === "01"));
  assert(state().book("01"));
  assert.equal(act({ type: "remove", gate }), "");
  assert.equal(available(), 2);
});
test("a real local pass is matched by bay, revalidated on relocation and never double-counted", () => {
  assert.equal(state().book("01"), "");
  const p = active(state())!;
  assert.equal(p.bay, 8);
  approve();
  assert.equal(available(), 9);
  assert(!state().extend());
  assert.equal(act({ type: "report", gate, bay: 8, sample: false }), "");
  assert.equal(state().gates[0].incident?.match, p.id);
  assert(act({ type: "verify", gate }));
  assert(act({ type: "move", gate, bay: 9 }));
  assert.equal(bayName(laneBays(state(), lane(), 8).available[0]), "A06");
  state().update("01", { status: "Closed" });
  assert(act({ type: "move", gate, bay: 10 }));
  state().update("01", { status: "Open" });
  assert.equal(act({ type: "move", gate, bay: 10 }), "");
  assert.equal(active(state())?.bay, 10);
  assert.equal(available(), 8);
  assert.equal(state().gates[0].incident?.stage, "moved");
  assert.equal(act({ type: "verify", gate }), "");
  assert.equal(available(), 8);
  state().end();
  assert.equal(available(), 9);
});
test("unidentified reports go to the operator and outlive the ten-minute community timeout", () => {
  approve();
  assert.equal(act({ type: "report", gate, bay: 9, sample: false }), "");
  assert(act({ type: "remove", gate }));
  assert(act({ type: "move", gate, bay: 10 }));
  assert(act({ type: "report", gate, bay: 9, sample: true }));
  state().tick(state().now + 660000);
  assert.equal(openCase(state().gates[0])?.stage, "operator");
  assert.equal(act({ type: "verify", gate }), "");
  assert(!openCase(state().gates[0]));
  assert.equal(available(), 9);
});
test("check-ins skip protected bays; sample relocation never changes another pass", () => {
  approve();
  assert.equal(state().book("01"), "");
  const bay = active(state())?.bay;
  assert.equal(bay, 10);
  assert.equal(act({ type: "report", gate, bay: 8, sample: true }), "");
  const next = laneBays(state(), lane(), 8).available[0];
  assert.notEqual(next, bay);
  assert.equal(act({ type: "move", gate, bay: next }), "");
  assert.equal(active(state())?.bay, bay);
  assert(!laneBays(state(), lane()).available.includes(next));
  assert.equal(act({ type: "verify", gate }), "");
  assert.equal(available(), 8);
});
test("driver checkout and pass expiry transfer unresolved alerts to the operator", () => {
  for (const expire of [false, true]) {
    state().reset();
    assert.equal(state().book("01"), "");
    approve();
    assert.equal(act({ type: "report", gate, bay: 8, sample: false }), "");
    if (expire) state().tick(state().now + 3600001);
    else state().end();
    assert.equal(openCase(state().gates[0])?.stage, "operator");
  }
});

test("ignored driver alert charges the matched pass once and preserves the split after clearance", () => {
  state().book("01");
  const id = active(state())!.id;
  approve();
  assert.equal(act({ type: "report", gate, bay: 8, sample: false }), "");
  const opened = state().gates[0].incident!.opened;
  state().tick(opened + 299999);
  assert.equal(state().penalties.length, 0);
  state().tick(opened + 300000);
  state().tick(opened + 301000);
  assert.equal(state().penalties.length, 1);
  const f = state().penalties[0];
  assert.equal(f.passId, id);
  assert.deepEqual(
    [f.operator, f.resident, f.operator + f.resident],
    [400, 100, 500],
  );
  assert.equal(openCase(state().gates[0])?.stage, "driver");
  assert.equal(act({ type: "move", gate, bay: 10 }), "");
  assert.equal(act({ type: "verify", gate }), "");
  state().end();
  assert.equal(state().penalties.length, 1);
  assert.equal(state().penalties[0].passId, id);
});
test("timely relocation, unmatched vehicles, and cancelled alerts cannot generate penalties", () => {
  for (const reason of ["moved", "unknown", "closed", "checkout"]) {
    state().reset();
    if (reason === "checkout") state().book("01");
    approve();
    act({ type: "report", gate, bay: 8, sample: reason !== "unknown" });
    if (reason === "moved")
      assert.equal(act({ type: "move", gate, bay: 10 }), "");
    if (reason === "closed") assert.equal(act({ type: "verify", gate }), "");
    if (reason === "checkout") state().end();
    state().tick(state().now + 400000);
    assert.equal(state().penalties.length, 0, reason);
  }
});
test("timer skip isolates the sample pass and cannot charge twice or change other clocks", () => {
  state().book("02");
  approve();
  act({ type: "report", gate, bay: 8, sample: true });
  const id = state().gates[0].incident!.penaltyId!;
  const now = state().now;
  assert(act({ type: "skip", gate, id: "other" }));
  assert.equal(act({ type: "skip", gate, id }), "");
  act({ type: "skip", gate, id });
  assert.equal(state().now, now);
  state().tick(now + 400000);
  assert.equal(state().penalties.length, 1);
  assert.equal(state().penalties[0].passId, "DEMO-" + id);
  state().reset();
  assert.deepEqual(state().penalties, []);
});
