import test from "node:test";
import assert from "node:assert/strict";
import {
  createLanes,
  destinations,
  alignLanes,
  distance,
  type Point,
} from "../lib/data";
import { anchor, walkRoute, parkingLine, lengthOf, mix } from "../lib/network";
import { projection, streets } from "../lib/city";
import models from "../lib/buildings.json";

const lanes = createLanes(0);
test("every seeded parking line is centred on a road and clear of intersections", () => {
  for (const l of lanes) {
    const [a, b] = parkingLine(l.area, l.p, l.vertical);
    assert(lengthOf(l.p, mix(a, b, 0.5)) < 1e-6);
    for (const p of [a, b]) {
      const point = anchor(l.area, p);
      assert(lengthOf(point.point, p) < 1e-6);
      assert(point.t > 0.1 && point.t < 0.9);
    }
  }
});
test("walks stay on streets and match the estimate shown in the UI", () => {
  for (const d of destinations)
    for (const l of lanes.filter((l) => l.area === d.area)) {
      const path = walkRoute(d.area, d.p, l.p);
      assert(lengthOf(path[0], anchor(d.area, d.p).point) < 1e-6);
      assert(lengthOf(path[path.length - 1], l.p) < 1e-6);
      let total = 0;
      for (let i = 1; i < path.length; i++) {
        const p = mix(path[i - 1], path[i], 0.5);
        assert(lengthOf(anchor(d.area, p).point, p) < 1e-6);
        total += lengthOf(path[i - 1], path[i]);
      }
      assert(Math.abs(distance(l.p, d.p, d.area) - total) <= 10);
    }
});
test("stored parking data survives a street layout change", () => {
  const old = lanes.map((l) => ({ ...l, occupied: 4, p: [12, 43] as Point }));
  const aligned = alignLanes(old);
  assert.deepEqual(
    aligned.map((l) => l.p),
    lanes.map((l) => l.p),
  );
  assert(aligned.every((l) => l.occupied === 4));
});
test("Blender models have valid mesh indices and extrude upwards in map space", () => {
  const city = streets("Sitabuldi");
  const types = new Set(city.buildings.map((b) => b.model));
  types.add("Interchange");
  assert.equal(types.size, 7);
  for (const name of types)
    for (const part of models[name]) {
      assert(part.f.length > 0);
      for (const f of part.f) {
        assert.equal(f.length, 4);
        for (const index of f) assert(part.v[index].every(Number.isFinite));
      }
    }
  const project = projection({
    cx: 400,
    cy: 300,
    pitch: 0.89,
    rot: 0.35,
    focal: 900,
    k: 1,
    x: 0,
    y: 0,
  });
  assert(project([0, 0], 35)[1] < project([0, 0])[1]);
});
