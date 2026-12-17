import { type Point, type Area, areas, destinations } from "./data";
type Parcel = { poly: Point[]; height: number; tone: number; xy: Point };
type Line = { path: Point[]; size: number };
const tau = Math.PI * 2;
const mix = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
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
  const nodes: Record<string, Point> = {};
  for (let i = -16; i <= 16; i++)
    for (let j = -18; j <= 18; j++) {
      const x =
        i * 148 +
        (rand() - 0.5) * (i ? 42 : 6) +
        Math.sin(j * 0.84) * Math.max(0, Math.abs(i) - 1) * 16;
      const y =
        j * 122 +
        (rand() - 0.5) * (j ? 38 : 7) +
        Math.sin(i * 0.92) * Math.max(0, Math.abs(j) - 1) * 12;
      nodes[i + "," + j] = [x, y];
    }
  const node = (i: number, j: number) => nodes[i + "," + j];
  const width = (i: number) =>
    !i ? 30 : i % 4 === 0 ? 17 : i % 3 === 0 ? 12 : 8;
  for (let i = -15; i < 16; i++)
    for (let j = -17; j < 18; j++) {
      const a = node(i, j),
        b = node(i + 1, j),
        c = node(i + 1, j + 1),
        d = node(i, j + 1);
      roads.push(
        { path: [a, b], size: width(j) },
        { path: [a, d], size: width(i) },
      );
      const loc = (u: number, v: number) => mix(mix(a, b, u), mix(d, c, u), v);
      const x0 = (width(i) / 2 + 5) / 148,
        x1 = 1 - (width(i + 1) / 2 + 5) / 148,
        y0 = (width(j) / 2 + 5) / 122,
        y1 = 1 - (width(j + 1) / 2 + 5) / 122;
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
        rand() < 0.052
      ) {
        const trees: Point[] = Array.from({ length: 67 }, () =>
          xy(rand(), rand()),
        );
        parks.push({ path: rect(0, 0, 1, 1), trees });
        continue;
      }
      const cols = 2 + Math.floor(rand() * 3),
        rows = 2 + Math.floor(rand() * 3);
      const split = 0.35 + rand() * 0.3;
      if (cols > 2)
        roads.push({ path: [loc(split, 0), loc(split, 1)], size: 3 });
      if (rows > 2) roads.push({ path: [loc(0, 0.5), loc(1, 0.5)], size: 3 });
      const tall = rand() < 0.28;
      for (let v = 0; v < rows; v++)
        for (let u = 0; u < cols; u++) {
          if (rand() < 0.12) continue;
          const w = (0.6 + rand() * 0.36) / cols,
            h = (0.56 + rand() * 0.4) / rows;
          const x = (u + rand() * 0.1) / cols,
            y = (v + rand() * 0.1) / rows;
          const height =
            5 + rand() * 15 + (tall && rand() < 0.35 ? rand() * 54 : 0);
          const poly = rect(x, y, w, h);
          if (rand() < 0.24)
            poly.splice(
              2,
              1,
              xy(x + w, y + 0.53 * h),
              xy(x + 0.63 * w, y + 0.53 * h),
              xy(x + 0.63 * w, y + h),
            );
          buildings.push({
            poly,
            height,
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
export const metro: Point[][] = [
  [
    [-2250, -210],
    [-810, -128],
    [-596, -46],
    [-366, 0],
    [0, 0],
    [299, 0],
    [430, 12],
    [700, 127],
    [2250, 195],
  ],
  [
    [-95, -2200],
    [14, -570],
    [0, -250],
    [0, 0],
    [0, 244],
    [-48, 486],
    [-132, 2200],
  ],
];
export function paint(
  canvas: HTMLCanvasElement,
  city: City,
  v: View,
  area: Area,
  traffic: boolean,
  transit: boolean,
  detail: boolean,
) {
  const g = canvas.getContext("2d")!,
    w = canvas.clientWidth,
    h = canvas.clientHeight;
  const res = Math.min(2, window.devicePixelRatio || 1);
  if (
    canvas.width !== Math.round(w * res) ||
    canvas.height !== Math.round(h * res)
  ) {
    canvas.width = Math.round(w * res);
    canvas.height = Math.round(h * res);
  }
  g.setTransform(res, 0, 0, res, 0, 0);
  const p = projection(v);
  g.fillStyle = "#101d2e";
  g.fillRect(0, 0, w, h);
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
  const visible = ([x, y]: Point, m = 180) =>
    x > -m && x < w + m && y > -m && y < h + m;
  const radius = ((w + h) / v.k) * 1.4;
  const near = ([x, y]: Point) =>
    Math.abs(x - v.x) < radius && Math.abs(y - v.y) < radius;
  const planar = (q: Point) => p(q);
  g.lineJoin = "round";
  g.lineCap = "round";
  const roads = city.roads
    .filter((r) => near(r.path[0]) && visible(p(r.path[0]), 250 * v.k))
    .map((r) => ({ ...r, path: r.path.map(planar) }));
  for (const road of roads) line(road.path, (road.size + 3) * v.k, "#344459");
  for (const road of roads)
    line(road.path, road.size * v.k, road.size > 12 ? "#27394e" : "#1c2c40");
  for (const road of roads)
    if (road.size >= 12) {
      g.setLineDash([5 * v.k, 6 * v.k]);
      line(road.path, 0.9 * v.k, "#506074");
      g.setLineDash([]);
    }
  for (const park of city.parks)
    if (visible(p(park.path[0]), 210 * v.k)) {
      fill(park.path.map(planar), "#123737");
      if (detail)
        for (const [i, t] of park.trees.entries()) {
          g.fillStyle = ["#1b4843", "#12443e", "#113433", "#16403c"][i % 4];
          g.beginPath();
          g.arc(...p(t), v.k * (3 + (i % 6)), 0, tau);
          g.fill();
        }
    }
  const blocks = city.buildings
    .filter((b) => near(b.xy) && visible(p(b.xy), 95 * v.k))
    .map((b) => ({ b, y: p(b.xy)[1] }))
    .sort((a, b) => a.y - b.y);
  const roofs = [
    "#283b51",
    "#25374b",
    "#304359",
    "#243549",
    "#33475c",
    "#293c54",
  ];
  for (const { b } of blocks) {
    const floor = b.poly.map(planar),
      roof = b.poly.map((q) => p(q, b.height));
    if (v.pitch > 0.01) {
      fill(floor, "#07111f");
      for (let i = 0; i < floor.length; i++) {
        const j = (i + 1) % floor.length,
          f = floor[i],
          e = floor[j],
          r = roof[i],
          t = roof[j];
        if ((e[0] - f[0]) * (r[1] - f[1]) - (e[1] - f[1]) * (r[0] - f[0]) <= 0)
          continue;
        fill([f, e, t, r], i % 2 ? "#1b2b41" : "#111f34");
        if (detail && b.height > 17 && v.k > 0.65) {
          g.setLineDash([2.5 * v.k, 3 * v.k]);
          for (let u = 4; u < b.height; u += 5)
            line(
              [mix(f, r, u / b.height), mix(e, t, u / b.height)],
              1 * v.k,
              b.tone > 0.89 ? "#766252" : "#33465b",
            );
          g.setLineDash([]);
        }
      }
    }
    fill(roof, roofs[Math.floor(b.tone * roofs.length)]);
    if (detail && v.k > 0.52) {
      g.strokeStyle = "#405268";
      g.lineWidth = 0.65 * v.k;
      g.stroke();
      if (b.tone > 0.5) {
        const center = p(b.xy, b.height);
        fill(
          roof.map((q) => mix(q, center, 0.48)),
          "#1b2d427c",
        );
      }
      if (b.height > 22) {
        const center = p(b.xy, b.height + 1);
        fill(
          roof.map((q) => mix(q, center, 0.72)),
          "#435369",
        );
      }
    }
  }
  if (traffic)
    for (const r of roads)
      if (r.size >= 12)
        line(
          r.path,
          4 * v.k,
          ["#f43f5e", "#f59e0b", "#22c55e"][
            Math.abs(Math.round(r.path[0][0] / v.k)) % 3
          ] + "b5",
        );
  if (transit && area !== "Sadar")
    metro.slice(0, area === "Sitabuldi" ? 2 : 1).forEach((track, i) => {
      const color = i ? "#F97316" : "#06B6D4",
        route = track.map((q) => p(q, 3));
      line(route, 11 * v.k, "#06101e");
      line(route, 7 * v.k, color);
      line(route, 3.5 * v.k, i ? "#943716" : "#00617a");
      g.setLineDash([9 * v.k, 6 * v.k]);
      line(route, 1.5 * v.k, i ? "#ffb36a" : "#67e8f9");
      g.setLineDash([]);
      for (const q of [route[2], route[5]]) {
        g.beginPath();
        g.arc(...q, 5 * v.k, 0, tau);
        g.fillStyle = "white";
        g.fill();
        g.lineWidth = 2.5 * v.k;
        g.strokeStyle = color;
        g.stroke();
      }
    });
  const fog = g.createLinearGradient(0, 0, 0, h);
  fog.addColorStop(0, "#07111fa0");
  fog.addColorStop(0.35, "#07111f05");
  fog.addColorStop(0.7, "#07111f09");
  fog.addColorStop(1, "#07111f60");
  g.fillStyle = fog;
  g.fillRect(0, 0, w, h);
  if (w < 600 && h < 400) return;
  g.textAlign = "center";
  g.lineJoin = "round";
  g.lineWidth = 4;
  g.strokeStyle = "#101d2e";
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
      g.translate(...p(q));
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
        normal(theta + Math.PI / 2),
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
  (
    [
      [42, 168],
      [293, -219],
      [188, -119],
      [-504, -242],
      [-298, 247],
      [422, 366],
    ] as Point[]
  ).forEach((q, i) =>
    label(
      roadsNamed[i],
      q,
      i < 2 ? normal(theta + Math.PI / 2) : normal(theta),
      "500 11px Arial",
      "#a2b2c5",
    ),
  );
  if (v.k > 0.45)
    for (const d of destinations.filter(
      (d) => d.area === area && d.p[0] + d.p[1] !== 0,
    )) {
      const q: Point = [d.p[0], d.p[1]];
      if (v.k < 0.8 && ["Zero Mile", "Yashwant Stadium"].includes(d.name))
        continue;
      if (d.name === "Variety Square") {
        q[0] = -227;
        q[1] = -48;
      }
      if (d.name === "Sitabuldi Market") {
        q[0] = 200;
        q[1] = -63;
      }
      if (d.name === "Eternity Mall") {
        q[0] = 159;
        q[1] = 221;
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
        d.name.includes("Garden") ? "#72c2a5" : "#c1cfde",
      );
    }
  if (area === "Sitabuldi") {
    if (v.k > 0.65)
      label("S I T A B U L D I", [7, -181], 0, "bold 15px Arial", "#a1afc4");
    if (v.k > 0.75)
      label("D H A N T O L I", [-270, 465], 0, "bold 16px Arial", "#879ab0");
    if (w > 740)
      label("Sitabuldi Fort", [370, -389], 0, "600 14px Arial", "#bdcadb");
  }
}
