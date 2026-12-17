import test from "node:test";
import assert from "node:assert/strict";
import { impact, info, metrics, rank, useGrid, active } from "../lib/store";
import { defaults, scenario } from "../lib/data";
const state = useGrid.getState;
const lane = (n = 0) => state().lanes[n];
const current = (n = 0) => info(state(), lane(n));
test.beforeEach(() => state().reset());
test("ranked suggestions are deterministic, vehicle-compatible and safe", () => {
  assert.equal(lane().name, "Variety Square Lane");
  assert.deepEqual(
    rank(state())
      .slice(0, 3)
      .map((l) => l.id),
    ["01", "02", "03"],
  );
  for (const id of ["04", "05", "08", "12"])
    assert(!rank(state()).some((l) => l.id === id));
  state().update("01", { open: 16 });
  assert.equal(current().status, "Outside hours");
  state().update("02", { status: "Closed" });
  state().update("03", { status: "Restricted" });
  assert(rank(state()).every((l) => +l.id > 3));
  state().patch({ filters: { ...defaults, access: "Private", cost: "Paid" } });
  assert(
    rank(state()).length > 0 && rank(state()).every((l) => l.listing && l.fee),
  );
});
test("public check-in is unique, reversible, and expires", () => {
  const free = current().free;
  assert.equal(state().book("01"), "");
  assert(state().book("02"));
  assert.equal(current().free, free - 1);
  assert(state().extend());
  state().end();
  state().end();
  assert.equal(current().free, free);
  assert.equal(state().book("01"), "");
  state().tick(state().now + 3600001);
  assert(!active(state()));
  assert.equal(current().free, free);
});
test("no booking when closed, full, or beyond permitted hours", () => {
  state().update("09", { status: "Closed" });
  assert(state().book("09"));
  assert(state().book("04"));
  assert(state().book("01", 9));
  assert(!active(state()));
});
test("offline confidence drops, reports expire and stale lanes are excluded", () => {
  const start = state().now,
    before = current().confidence;
  state().sensorAction("01", "Toggle sensor");
  assert(current().confidence < before);
  assert.equal(state().report("01", "Road blocked"), "");
  assert(state().report("01", "Space available"));
  assert.equal(current().free, 0);
  state().tick(start + 11 * 60000);
  assert.equal(current().status, "Open");
  state().tick(start + 46 * 60000);
  assert.equal(current().status, "Stale data");
  assert(!rank(state()).includes(lane()));
});
test("movement and occupancy are distinct, controlled confirmations reconcile", () => {
  const n = current().free;
  state().sensorAction("01", "Vehicle entered");
  state().sensorAction("01", "Passed through");
  assert.equal(current().free, n);
  state().sensorAction("01", "Confirm parked");
  assert.equal(current().free, n - 1);
  state().sensorAction("01", "Switch mode");
  state().sensorAction("01", "Vehicle entered");
  assert.equal(current().free, n - 2);
  state().sensorAction("01", "Confirm parked");
  assert.equal(current().free, n - 2);
  state().sensorAction("01", "Vehicle entered");
  assert.equal(state().book("01"), "");
  assert.equal(current().free, n - 3);
  state().end();
  assert.equal(current().free, n - 2);
});
test("hardware and capacity changes preserve inventory accounting", () => {
  state().book("01");
  state().update("01", { capacity: 1 });
  for (let i = 0; i < 40; i++) {
    state().sensorAction("01", i % 2 ? "Confirm parked" : "Vehicle entered");
    assert(current().count <= 1 && current().free >= 0);
  }
  const m = metrics(state());
  assert.equal(m.capacity, m.occupied + m.free + m.unavailable);
  state().reset();
  assert.equal(current().free, 12);
  assert.equal(state().passes.length, 0);
});
test("impact example and demand conservation", () => {
  const x = impact(scenario);
  assert.deepEqual(
    [x.main, x.after, x.time, x.beforeUtil, x.afterUtil],
    [120, 72, 4, 32, 76],
  );
  for (const demand of [60, 155, 300])
    for (const capacity of [20, 109, 432])
      for (const adoption of [0, 50, 100]) {
        const v = impact({ ...scenario, demand, capacity, adoption });
        assert.equal(v.after + v.moved + v.base, demand);
        assert(v.base + v.moved <= v.capacity && v.after >= 0);
      }
});
