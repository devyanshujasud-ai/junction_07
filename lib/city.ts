import { type Point, type Area, areas, destinations } from "./data";
import { junction, lengthOf, mix, anchor, segment } from "./network";
import { building, type Parcel } from "./architecture";
type Line = { path: [Point, Point]; size: number; mark: number };
const tau = Math.PI * 2;
function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function streets(area: Area) {
  const rand = noise(78 + areas.indexOf(area) * 400);
  const roads: Line[] = [],
    buildings: Parcel[] = [],
    parks: { path: Point[]; trees: Point[] }[] = [];
  const node = (i: number, j: number) => junction(area, i, j);
  const width = (n: number) =>
    !n ? 34 : n % 3 === 0 ? 18 : n % 2 === 0 ? 14 : 12;
  for (let i = -16; i <= 16; i++)
    for (let j = -18; j <= 18; j++) {
      const a = node(i, j),
        b = node(i + 1, j),
        c = node(i + 1, j + 1),
        d = node(i, j + 1);
      roads.push(
        { path: [a, b], size: width(j), mark: rand() },
        { path: [a, d], size: width(i), mark: rand() },
      );
      const loc = (u: number, v: number) => mix(mix(a, b, u), mix(d, c, u), v);
      const x0 = (width(i) / 2 + 6) / 148,
        x1 = 1 - (width(i + 1) / 2 + 6) / 148;
      const y0 = (width(j) / 2 + 6) / 122,
        y1 = 1 - (width(j + 1) / 2 + 6) / 122;
      const xy = (u: number, v: number) =>
        loc(x0 + u * (x1 - x0), y0 + v * (y1 - y0));
      const rect = (x: number, y: number, w: number, h: number) => [
        xy(x, y),
        xy(x + w, y),
        xy(x + w, y + h),
        xy(x, y + h),
      ];
      if (
        (i === -3 && j === -2) ||
        (i === 2 && j === 1) ||
        (i === 0 && j === -3) ||
        (i === -2 && j === 2) ||
        rand() < 0.045
      ) {
        parks.push({
          path: rect(0, 0, 1, 1),
          trees: Array.from({ length: 80 }, () => xy(rand(), rand())),
        });
        continue;
      }
      const cols = rand() > 0.66 ? 4 : 3,
        rows = rand() > 0.42 ? 3 : 2;
      const tall = rand() < 0.37;
      for (let v = 0; v < rows; v++)
        for (let u = 0; u < cols; u++) {
          if (rand() < 0.13) continue;
          const w = (0.64 + rand() * 0.29) / cols,
            h = (0.63 + rand() * 0.29) / rows;
          const x = (u + 0.04 + rand() * 0.06) / cols,
            y = (v + 0.03 + rand() * 0.06) / rows;
          const hazard = Math.abs(i) < 2 && Math.abs(j) < 2;
          const r = rand();
          let model: Parcel["model"] =
            r < 0.07
              ? "Mill"
              : r < 0.38
                ? "Terrace"
                : r < 0.77
                  ? "Arcade"
                  : "Courtyard";
          if (tall && r > 0.81) model = r > 0.92 ? "Exchange" : "Residency";
          if (hazard && v === 0 && u === 0 && (i === 1 || i === -1) && j !== 0)
            model = j === 1 ? "Residency" : "Exchange";
          if ((j === 0 && v === 0) || (i === 0 && u === 0))
            model = r > 0.44 ? "Arcade" : "Terrace";
          const floors = {
            Mill: 12,
            Terrace: 16,
            Arcade: 23,
            Courtyard: 34,
            Residency: 48,
            Exchange: 65,
          };
          buildings.push({
            poly: rect(x, y, w, h),
            height: floors[model] * (0.77 + rand() * 0.46),
            model,
            tone: rand(),
            xy: xy(x + w / 2, y + h / 2),
          });
        }
    }
  return { roads, buildings, parks };
}
export type View = {
  x: number;
  y: number;
  k: number;
  cx: number;
  cy: number;
  rot: number;
  pitch: number;
  focal: number;
};
export function projection(v: View) {
  const a = Math.cos(v.rot),
    b = Math.sin(v.rot),
    c = Math.cos(v.pitch),
    s = Math.sin(v.pitch);
  return ([x, y]: Point, z = 0): Point => {
    const dx = x - v.x,
      dy = y - v.y,
      ry = b * dx + a * dy;
    const k = v.k / Math.max(0.1, 1 - ((ry * s + z * c) * v.k) / v.focal);
    return [v.cx + (a * dx - b * dy) * k, v.cy + (ry * c - z * s) * k];
  };
}
export type City = ReturnType<typeof streets>;
export function paint(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  city: City,
  v: View,
  area: Area,
  traffic: boolean,
  transit: boolean,
  detail: boolean,
  protectedPaths: Point[][],
  w: number,
  h: number,
  pixelRatio: number,
  margin = 0,
) {
  const g = canvas.getContext("2d") as
    CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const res = Math.min(2, Math.max(w * h < 1550000 ? 1.5 : 1, pixelRatio || 1));
  if (
    canvas.width !== Math.round((w + 2 * margin) * res) ||
    canvas.height !== Math.round((h + 2 * margin) * res)
  ) {
    canvas.width = Math.round((w + 2 * margin) * res);
    canvas.height = Math.round((h + 2 * margin) * res);
  }
  g.setTransform(res, 0, 0, res, margin * res, margin * res);
  const p = projection(v);
  g.fillStyle = "#ffffff";
  g.fillRect(-margin, -margin, w + 2 * margin, h + 2 * margin);
  function path(poly: Point[], closed = false) {
    g.beginPath();
    g.moveTo(...poly[0]);
    for (let i = 1; i < poly.length; i++) g.lineTo(...poly[i]);
    if (closed) g.closePath();
  }
  function fill(poly: Point[], color: string) {
    path(poly, true);
    g.fillStyle = color;
    g.fill();
  }
  function line(poly: Point[], size: number, color: string) {
    path(poly);
    g.strokeStyle = color;
    g.lineWidth = size;
    g.stroke();
  }
  const visible = ([x, y]: Point, m = 180) => {
    m += margin;
    return x > -m && x < w + m && y > -m && y < h + m;
  };
  const radius = ((w + h) / v.k) * 1.4;
  const near = ([x, y]: Point) =>
    Math.abs(x - v.x) < radius && Math.abs(y - v.y) < radius;
  const planar = (q: Point) => p(q);
  g.lineJoin = "round";
  g.lineCap = "round";
  const roads = city.roads.filter(
    (r) => near(r.path[0]) && visible(p(r.path[0]), 260 * v.k),
  );
  function roadPoint(r: Line, t: number, offset: number): Point {
    const [a, b] = r.path,
      l = lengthOf(a, b);
    return [
      a[0] + t * (b[0] - a[0]) - ((b[1] - a[1]) * offset) / l,
      a[1] + t * (b[1] - a[1]) + ((b[0] - a[0]) * offset) / l,
    ];
  }
  function strip(
    r: Line,
    offset: number,
    width: number,
    color: string,
    start = 0,
    end = 1,
    height = 0,
  ) {
    const lo = offset - width / 2,
      hi = offset + width / 2;
    fill(
      [
        p(roadPoint(r, start, lo), height),
        p(roadPoint(r, end, lo), height),
        p(roadPoint(r, end, hi), height),
        p(roadPoint(r, start, hi), height),
      ],
      color,
    );
  }
  g.fillStyle = "#e1e1d9";
  g.fillRect(-margin, -margin, w + 2 * margin, h + 2 * margin);
  const trees: Point[] = [];
  if (!detail) {
    for (const r of roads) line(r.path.map(planar), r.size * v.k, "#ffffff");
  } else {
    for (const r of roads) {
      strip(r, 0, r.size + 7, "#ced4d6", -0.025, 1.025);
      strip(r, 0, r.size + 2, "#b1bec7");
    }
    for (const r of roads)
      strip(r, 0, r.size, r.size > 20 ? "#e4e9ec" : "#f7f8f9", -0.05, 1.05);
    for (const r of roads) {
      const main = r.size >= 30;
      const k = v.k;
      const segment = (o: number) => [
        p(roadPoint(r, 0.14, o)),
        p(roadPoint(r, 0.86, o)),
      ];
      if (r.size >= 17 || k > 0.76) {
        g.setLineDash([3 * k, 4 * k]);
        if (main) {
          line(segment(-8), k * 0.72, "#8699adaa");
          line(segment(8), k * 0.72, "#8699adaa");
        } else line(segment(0), k * 0.6, "#899bad99");
        g.setLineDash([]);
      }
      if (detail && k > 0.6 && visible(p(roadPoint(r, 0.5, 0)), 115 * k)) {
        for (const side of [-1, 1]) {
          line(segment(side * (r.size / 2 - 1)), 0.55 * k, "#99aaba99");
          for (let i = 0; i < 3; i++) {
            const t = 0.2 + 0.28 * i + 0.12 * r.mark;
            if ((r.mark * 31 + i + side * 2) % 3 < 1.5)
              trees.push(roadPoint(r, t, side * (r.size / 2 + 3.5)));
            if ((r.mark * 23 + i + side * 3) % 3 < 0.96) {
              const o = side * (main ? 11 : r.size * 0.26);
              strip(r, o, 2.4, "#061321", t - 0.02, t + 0.02);
              strip(
                r,
                o,
                2.05,
                ["#929aa7", "#4a6b8b", "#b0a08a", "#a75049"][
                  Math.floor(r.mark * 4)
                ],
                t - 0.016,
                t + 0.016,
              );
              strip(r, o, 1.9, "#0f213a", t - 0.011, t + 0.011);
              strip(r, o, 1.2, "#ffdc9e", t + 0.012 * side, t + 0.016 * side);
            }
          }
        }
        if (r.size >= 14 || r.mark > 0.76)
          for (let d = -r.size / 2 + 1; d < r.size / 2; d += 1.7)
            strip(r, d, 0.85, "#8b9fae99", 0.145, 0.17);
      }
    }
  }
  for (const park of city.parks)
    if (visible(p(park.path[0]), 210 * v.k)) {
      fill(park.path.map(planar), "#c2e3ba");
      if (detail) trees.push(...park.trees);
      line([p(park.path[0]), p(park.path[2])], 1.6 * v.k, "#fff6ce");
    }
  const blocks = city.buildings
    .filter((b) => {
      if (!near(b.xy)) return false;
      const [x, y] = p(b.xy);
      return (
        x > -margin - 60 * v.k &&
        x < w + margin + 60 * v.k &&
        y > -margin - 35 * v.k &&
        y < h + margin + v.k * (b.height + 64)
      );
    })
    .map((b) => ({ b, y: p(b.xy)[1] }))
    .sort((a, b) => a.y - b.y);
  if (detail && v.pitch > 0.01) {
    for (const { b } of blocks) {
      const h = b.height * Math.sin(v.pitch);
      const shadow = b.poly.map(([x, y]) => p([x + h * 0.51, y - h * 0.62]));
      const ground = b.poly.map(planar);
      fill(
        [ground[0], shadow[0], shadow[1], shadow[2], ground[2], ground[3]],
        "#3040555a",
      );
      if (detail && v.k > 0.6) {
        fill(ground, "#07111f");
        g.lineWidth = v.k * 5;
        g.strokeStyle = "#040e1d6b";
        g.stroke();
      }
    }
  }
  for (const [i, t] of trees.entries()) {
    const [x, y] = p(t);
    if (!visible([x, y], 18 * v.k)) continue;
    const radius = (3 + (i % 4) * 0.85) * v.k;
    g.fillStyle = "#405f4844";
    g.beginPath();
    g.arc(x + radius * 0.55, y - 0.4 * radius, radius * 1.2, 0, tau);
    g.fill();
    const top = y - radius * Math.sin(v.pitch);
    g.fillStyle = ["#62a66f", "#539368", "#82b575", "#689f61"][i % 4];
    g.beginPath();
    g.arc(x, top, radius, 0, tau);
    g.fill();
    if (detail) {
      for (let n = 0; n < 5; n++) {
        const angle = n * 2.4 + i;
        g.fillStyle = [
          "#c2ec9865",
          "#8dc77898",
          "#246455a3",
          "#3d7d6480",
          "#6f996e5a",
        ][n];
        g.beginPath();
        g.arc(
          x + radius * (Math.sin(angle) * 0.43 - 0.08),
          top + radius * (Math.cos(angle) * 0.43 - 0.12),
          radius * (0.58 - n * 0.06),
          0,
          tau,
        );
        g.fill();
      }
    }
  }
  if (traffic)
    for (const r of roads)
      if (r.size >= 14)
        strip(
          r,
          r.size * 0.28,
          3,
          ["#b91c32", "#a85600", "#007443"][Math.floor(r.mark * 3)] + "bc",
          0.03,
          0.97,
        );
  // Compress only buildings whose projected silhouette hides a highlighted street.
  const corridors = protectedPaths.flatMap((path) =>
    path.slice(1).map((q, i) => [p(path[i]), p(q)]),
  );
  for (const { b } of blocks) {
    const size =
      v.k *
      Math.min(1, v.focal / (v.focal + Math.max(0, v.cy - p(b.xy)[1]) * 1.5));
    let height = b.height;
    if (detail && v.pitch > 0.01 && size > 0.44) {
      const [x, y] = p(b.xy),
        top = p(b.xy, height)[1];
      const reach = lengthOf(b.poly[0], b.poly[2]) * size * 0.48;
      for (const [[x1, y1], [x2, y2]] of corridors) {
        if (
          Math.min(x1, x2) > x + reach ||
          Math.max(x1, x2) < x - reach ||
          Math.min(y1, y2) > y ||
          Math.max(y1, y2) < top - reach
        )
          continue;
        const t = Math.max(
          0,
          Math.min(
            1,
            ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) /
              ((x2 - x1) ** 2 + (y2 - y1) ** 2 || 1),
          ),
        );
        const gap = y - (y1 + (y2 - y1) * t);
        if (gap > 0 && Math.abs(x - x1 - (x2 - x1) * t) < reach) {
          height = Math.min(
            height,
            Math.max(
              4,
              (b.height * (gap - reach * 0.58 - 3)) / Math.max(1, y - top),
            ),
          );
        }
      }
    }
    building(
      g,
      p,
      height === b.height ? b : { ...b, height },
      size,
      v.pitch > 0.01,
      detail,
    );
  }
  if (transit && area !== "Sadar") {
    for (const vertical of area === "Sitabuldi" ? [true, false] : [false]) {
      const route: Line = {
        path: vertical
          ? [
              [0, -2500],
              [0, 2500],
            ]
          : [
              [-2500, 0],
              [2500, 0],
            ],
        size: 12,
        mark: 0,
      };
      const color = vertical ? "#f97316" : "#16d6ee";
      const z = v.pitch > 0.01 ? (vertical ? 8 : 12) : 0;
      // Separate rail decks share the road axis. Scale offsets in metres, not pixels.
      for (let n = -55; n <= 55; n++) {
        const foot = roadPoint(route, 0.5 + n * 0.009, 0);
        if (!visible(p(foot))) continue;
        line([p(foot), p(foot, z)], v.k * 3.5, "#778795");
      }
      const point = (n: number, o: number) =>
        p(roadPoint(route, 0.5 + n / 5000, o), z);
      const beam = (o: number, width: number, style: string) => {
        // Segment the long strip so the camera's near plane never folds a rail.
        for (let n = -2400; n < 2400; n += 100) {
          if (!visible(point(n, o), 350 * v.k)) continue;
          fill(
            [
              point(n, o - width / 2),
              point(n + 101, o - width / 2),
              point(n + 101, o + width / 2),
              point(n, o + width / 2),
            ],
            style,
          );
        }
      };
      beam(0, 13, "#07111f");
      beam(0, 10, "#536577");
      beam(0, 8, vertical ? "#713c25" : "#055065");
      for (const o of [-2.7, 2.7]) beam(o, 2.15, color);
      for (let n = -2000; n <= 2000; n += 8) {
        if (visible(point(n, 0), 10))
          line(
            [point(n, -2), point(n, 2)],
            v.k * 0.85,
            vertical ? "#ffb379" : "#69e7ee",
          );
      }
      for (const n of [-460, 460]) {
        const q = point(n, 0);
        g.beginPath();
        g.arc(...q, 5 * v.k, 0, tau);
        g.fillStyle = "#fff";
        g.fill();
        g.lineWidth = 2 * v.k;
        g.strokeStyle = color;
        g.stroke();
      }
    }
    building(
      g,
      p,
      {
        model: "Interchange",
        xy: [0, 0],
        height: 19,
        poly: [
          [-48, -14],
          [48, -14],
          [48, 14],
          [-48, 14],
        ],
        tone: 0.1,
      },
      v.k,
      v.pitch > 0.01,
      true,
    );
  }
  const fog = g.createLinearGradient(0, 0, 0, h);
  fog.addColorStop(0, "#fff3dc38");
  fog.addColorStop(0.35, "#f5fbff11");
  fog.addColorStop(0.7, "#ffffff04");
  fog.addColorStop(1, "#ffffff05");
  g.fillStyle = fog;
  g.fillRect(-margin, -margin, w + 2 * margin, h + 2 * margin);
  if (w < 600 && h < 400) return;
  g.textAlign = "center";
  g.lineJoin = "round";
  g.lineWidth = 4;
  g.strokeStyle = "#ffffff";
  function label(
    name: string,
    q: Point,
    angle: number,
    font: string,
    color: string,
  ) {
    g.save();
    g.translate(...p(q));
    g.rotate(angle);
    g.font = font;
    g.fillStyle = color;
    g.strokeText(name, 0, 0);
    g.fillText(name, 0, 0);
    g.restore();
  }
  const theta = Math.atan2(
    Math.sin(v.rot) * Math.cos(v.pitch),
    Math.cos(v.rot),
  );
  const normal = (angle: number) => Math.atan(Math.tan(angle));
  if (transit && area !== "Sadar" && w > 900 && v.k > 0.68) {
    function routeName(name: string, q: Point, angle: number, color: string) {
      g.save();
      g.translate(...p(q, v.pitch > 0.01 ? (q[0] === 0 ? 8 : 12) : 0));
      g.rotate(angle);
      g.font = "bold 10px Arial";
      g.fillStyle = "#07111f";
      g.beginPath();
      g.roundRect(-42, -9, 84, 17, 5);
      g.fill();
      g.strokeStyle = color;
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = color;
      g.fillText(name, 0, 3);
      g.restore();
    }
    routeName("AQUA LINE", [-257, 0], normal(theta), "#22d3ee");
    if (area === "Sitabuldi")
      routeName(
        "ORANGE LINE",
        [0, 210],
        normal(
          Math.atan2(Math.cos(v.rot) * Math.cos(v.pitch), -Math.sin(v.rot)),
        ),
        "#fb923c",
      );
  }
  const roadsNamed =
    area === "Sitabuldi"
      ? [
          "Wardha Rd",
          "Abhyankar Rd",
          "Sitabuldi Main Rd",
          "Amravati Rd",
          "South Ambazari Rd",
          "Great Nag Rd",
        ]
      : area === "Sadar"
        ? [
            "Mount Rd",
            "Residency Rd",
            "Kamptee Rd",
            "Link Rd",
            "Palm Rd",
            "Central Rd",
          ]
        : [
            "WHC Rd",
            "Canal Rd",
            "North Ambazari Rd",
            "Hill Rd",
            "College Rd",
            "Central Rd",
          ];
  if (w > 740 && v.k > 0.65) {
    const named: Point[] = [
      [0, 173],
      [293, -219],
      [188, -119],
      [-504, -242],
      [-298, 247],
      [422, 366],
    ];
    named.forEach((q, i) => {
      const a = anchor(area, q, i < 2),
        [from, to] = segment(area, a.i, a.j, a.axis);
      const [x, y] = p(from),
        [u, z] = p(to);
      const target = mix(from, to, 0.5);
      if (i === 0 && transit && area === "Sitabuldi") return;
      label(
        roadsNamed[i],
        target,
        normal(Math.atan2(z - y, u - x)),
        "500 11px Arial",
        "#425973",
      );
    });
  }
  if (v.k > 0.45)
    for (const d of destinations.filter(
      (d) => d.area === area && d.p[0] + d.p[1] !== 0,
    )) {
      const q: Point = [d.p[0], d.p[1]];
      if (v.k < 0.8 && ["Zero Mile", "Yashwant Stadium"].includes(d.name))
        continue;
      if (d.name === "Maharajbagh Garden") {
        q[0] = -344;
        q[1] = -189;
      }
      if (d.name === "Variety Square") {
        q[0] = -227;
        q[1] = -48;
      }
      if (d.name === "Sitabuldi Market") {
        q[0] = 176;
        q[1] = -63;
      }
      if (d.name === "Eternity Mall") {
        if (w <= 740 && v.k < 1) continue;
        q[0] = 210;
        q[1] = 284;
      }
      if (
        w > 740 &&
        v.k > 0.65 &&
        [
          "Eternity Mall",
          "Sitabuldi Market",
          "Maharajbagh Garden",
          "Zero Mile",
        ].includes(d.name)
      ) {
        const [x, y] = p(q);
        g.save();
        g.font = "600 13px Arial";
        g.translate(x - g.measureText(d.name).width * 0.5 - 15, y - 4);
        const garden = d.name.includes("Garden"),
          monument = d.name === "Zero Mile";
        g.fillStyle = garden ? "#157458" : monument ? "#475569" : "#865aa2";
        g.beginPath();
        g.arc(0, 0, 9, 0, tau);
        g.fill();
        g.strokeStyle = "#fff";
        g.lineWidth = 1.2;
        if (garden) {
          line(
            [
              [-4, 2],
              [0, -5],
              [4, 2],
              [-4, 2],
            ],
            1.2,
            "white",
          );
          line(
            [
              [0, 2],
              [0, 5],
            ],
            1.2,
            "white",
          );
        } else if (monument) {
          line(
            [
              [-4, 4],
              [4, 4],
            ],
            1.2,
            "white",
          );
          line(
            [
              [-2, 4],
              [0, -5],
              [2, 4],
            ],
            1.2,
            "white",
          );
        } else {
          g.strokeRect(-4, -2, 8, 6);
          g.beginPath();
          g.arc(0, -2, 2, Math.PI, 2 * Math.PI);
          g.stroke();
        }
        g.restore();
      }
      if (d.name === "Yashwant Stadium" && v.k < 1.2) continue;
      label(
        d.name,
        q,
        0,
        "600 13px Arial",
        d.name.includes("Garden") ? "#005f39" : "#223953",
      );
    }
  if (area === "Sitabuldi") {
    if (v.k > 0.65)
      label("S I T A B U L D I", [7, -181], 0, "bold 15px Arial", "#26415d");
    if (v.k > 0.75)
      label("D H A N T O L I", [-270, 465], 0, "bold 16px Arial", "#32485d");
    if (w > 740)
      label("Sitabuldi Fort", [370, -389], 0, "600 14px Arial", "#273e55");
  }
}
