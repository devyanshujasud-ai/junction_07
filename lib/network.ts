import type { Point, Area } from "./data";

// Integer coordinates are junctions. Shared warping keeps the streets continuous
// and leaves a straight right of way for both lines through the interchange.
export function junction(area: Area, i: number, j: number): Point {
  const a = area === "Sadar" ? 4 : area === "Dharampeth" ? 2 : 0;
  return [
    i * 148 +
      (i
        ? 16 * Math.sin(j * 0.83 + i * 0.4 + a) + 6 * Math.sin(i * j * 1.4)
        : 0),
    j * 122 +
      (j ? 14 * Math.cos(i * 0.85 + j * 0.63 + a) + 5 * Math.sin(i * j) : 0),
  ];
}
export const mix = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
export const lengthOf = (a: Point, b: Point) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);
export function segment(
  area: Area,
  i: number,
  j: number,
  vertical: boolean,
): [Point, Point] {
  return [
    junction(area, i, j),
    junction(area, i + Number(!vertical), j + Number(vertical)),
  ];
}
export function anchor(area: Area, q: Point, vertical?: boolean) {
  const col = Math.round(q[0] / 148),
    row = Math.round(q[1] / 122);
  let best = Infinity;
  let result = { point: q, i: col, j: row, axis: false, t: 0 };
  for (const axis of vertical === undefined ? [false, true] : [vertical]) {
    for (let i = col - 1; i <= col + 1; i++)
      for (let j = row - 1; j <= row + 1; j++) {
        const [a, b] = segment(area, i, j, axis);
        const t = Math.max(
          0,
          Math.min(
            1,
            ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) /
              lengthOf(a, b) ** 2,
          ),
        );
        const point = mix(a, b, t),
          d = lengthOf(point, q);
        if (d < best) {
          best = d;
          result = { point, i, j, axis, t };
        }
      }
  }
  return result;
}
export function parkingLine(area: Area, p: Point, vertical: boolean) {
  const { i, j, axis } = anchor(area, p, vertical);
  const [a, b] = segment(area, i, j, axis);
  return [mix(a, b, 0.18), mix(a, b, 0.82)];
}
// Search between temporary stops on road edges. The dataset is small, so a
// sorted frontier keeps this independent of routing APIs and map providers.
export function walkRoute(area: Area, start: Point, end: Point): Point[] {
  const a = anchor(area, start),
    b = anchor(area, end);
  if (a.i === b.i && a.j === b.j && a.axis === b.axis)
    return [a.point, b.point];
  const ends = (q: typeof a) => [
    [q.i, q.j],
    [q.i + Number(!q.axis), q.j + Number(q.axis)],
  ];
  const goal = ends(b),
    visited = new Set<string>();
  const queue = ends(a).map(([i, j]) => ({
    i,
    j,
    path: [a.point],
    cost: lengthOf(a.point, junction(area, i, j)),
  }));
  let best = Infinity,
    route: Point[] = [];
  while (queue.length) {
    queue.sort((x, y) => y.cost - x.cost);
    const { i, j, path, cost } = queue.pop()!;
    if (cost >= best) break;
    if (visited.has(i + "," + j)) continue;
    visited.add(i + "," + j);
    const p = junction(area, i, j);
    const next = [...path, p];
    if (goal.some(([x, y]) => x === i && y === j)) {
      const total = cost + lengthOf(p, b.point);
      if (total < best) {
        route = [...next, b.point];
        best = total;
      }
    }
    for (const [x, y] of [
      [i + 1, j],
      [i - 1, j],
      [i, j + 1],
      [i, j - 1],
    ])
      if (!visited.has(x + "," + y))
        queue.push({
          i: x,
          j: y,
          path: next,
          cost: cost + lengthOf(p, junction(area, x, y)),
        });
  }
  return route.filter((p, i) => !i || lengthOf(p, route[i - 1]) > 0.01);
}
