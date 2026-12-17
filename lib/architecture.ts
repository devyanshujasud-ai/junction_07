import models from "./buildings.json";
import type { Point } from "./data";
import { lengthOf, mix } from "./network";

export type Parcel = {
  poly: Point[];
  xy: Point;
  model: keyof typeof models;
  height: number;
  tone: number;
};
type Project = (point: Point, z?: number) => Point;
type Context = CanvasRenderingContext2D;
const colors: Record<string, [string, string, string]> = {
  plaster: ["#3d5065", "#202f44", "#526378"],
  glass: ["#1b4157", "#102234", "#344c63"],
  stone: ["#493f42", "#282f40", "#605356"],
  balcony: ["#324659", "#19293a", "#526877"],
  trim: ["#718396", "#3b536b", "#8297a9"],
  concrete: ["#48596a", "#2e3f53", "#4a5c70"],
  steel: ["#29394b", "#1b2b40", "#637382"],
  vent: ["#23344b", "#172335", "#111e31"],
  tile: ["#845344", "#58383a", "#a06852"],
  solar: ["#153249", "#132637", "#183c56"],
  pool: ["#265368", "#192a41", "#22949c"],
  crown: ["#7fdbff", "#53b0e7", "#4d7183"],
};
const atlas = new Map<string, HTMLCanvasElement>();
// A shared material atlas avoids emitting hundreds of individual faces for the
// panes, spandrels, railing shadows and mullions on every instance.
function facade(material: string, shade: number, variant: number) {
  const key = material + shade + variant;
  const cached = atlas.get(key);
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 384;
  const ctx = c.getContext("2d")!;
  const glass = material === "glass",
    balcony = material === "balcony";
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  rect(0, 0, 384, 384, colors[material][shade]);
  const rng = (x: number, y: number) =>
    Math.abs(Math.sin((x + 13) * (y + 7) + variant * 100) * 1029) % 1;
  for (let y = 0; y < 384; y += 24) {
    rect(0, y, 384, 4, "#09162b66");
    for (let x = 0; x < 384; x += 24) {
      const r = rng(x, y);
      const lit = r < (glass ? 0.14 : 0.2);
      const col = lit
        ? r < 0.048
          ? "#ffce88"
          : r < 0.095
            ? "#d6985b"
            : "#c2d6e0"
        : glass
          ? r > 0.73
            ? "#305775"
            : "#132e48"
          : r > 0.67
            ? "#233b52"
            : "#0c1929";
      const w = glass ? 22 : balcony ? 17 : 13,
        h = glass ? 20 : balcony ? 16 : 12;
      const a = x + (24 - w) / 2;
      rect(a - 1, y + 3, w + 2, h + 1, "#07111f");
      rect(a, y + 4, w, h - 1, col);
      rect(a + w * 0.56, y + 4, 1.4, h, "#0a192999");
      rect(a, y + 4, w, 2, "#07111f55");
      if (lit) rect(a - 3, y, 21, 23, "#ffc57317");
      if (!glass && !balcony) rect(a - 1, y + 16, w + 2, 1.6, "#90aac799");
    }
    if (balcony) {
      rect(0, y + 14, 384, 7, "#132237bf");
      rect(0, y + 14, 384, 1.4, "#9caec4");
      rect(0, y + 21, 384, 3, "#788a9f");
    } else rect(0, y + 22, 384, 1.4, "#7c9bb18a");
  }
  for (let x = 0; x < 384; x += glass ? 72 : 96) {
    rect(x, 0, glass ? 2 : 5, 384, glass ? "#86bfd6a0" : "#8294aa99");
    rect(x + 3, 0, 3, 384, "#0f1b2d66");
  }
  if (glass) {
    const reflection = ctx.createLinearGradient(0, 0, 190, 75);
    reflection.addColorStop(0, "#7cdcff07");
    reflection.addColorStop(0.5, "#7cdcff33");
    reflection.addColorStop(0.52, "#79cfff08");
    reflection.addColorStop(1, "#16587340");
    ctx.fillStyle = reflection;
    ctx.fillRect(0, 0, 384, 384);
  }
  if (shade) rect(0, 0, 384, 384, "#020e2866");
  atlas.set(key, c);
  return c;
}
function face(g: Context, points: Point[], color: string) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}
function windows(
  g: Context,
  corners: Point[],
  texture: HTMLCanvasElement,
  columns: number,
  rows: number,
) {
  const [bottom, left, right, base] = corners;
  // Overscan and clip to the true projected face at oblique camera angles.
  const across = mix(
    [right[0] - left[0], right[1] - left[1]],
    [base[0] - bottom[0], base[1] - bottom[1]],
    0.5,
  );
  const down = mix(
    [bottom[0] - left[0], bottom[1] - left[1]],
    [base[0] - right[0], base[1] - right[1]],
    0.5,
  );
  g.save();
  g.clip();
  g.transform(
    across[0] / columns,
    across[1] / columns,
    down[0] / rows,
    down[1] / rows,
    left[0],
    left[1],
  );
  g.drawImage(
    texture,
    0,
    0,
    (columns + 1) * 24,
    (rows + 1) * 24,
    0,
    0,
    columns + 1,
    rows + 1,
  );
  g.restore();
}
export function building(
  g: Context,
  p: Project,
  b: Parcel,
  k: number,
  pitched: boolean,
  detail: boolean,
) {
  const [a, c, d, e] = b.poly;
  const size = lengthOf(a, c) * k;
  const z = pitched ? b.height : 0;
  const model = models[b.model];
  const lod = detail && size >= 50 ? 2 : detail && size >= 24 ? 1 : 0;
  const variant = Math.floor(b.tone * 4);
  if (!pitched || size < 15 || !detail) {
    const roof = b.poly.map((q) => p(q, z));
    if (pitched && size > 9) {
      const bottom = b.poly.map((q) => p(q));
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        if (
          (roof[i][0] - bottom[i][0]) * (bottom[j][1] - bottom[i][1]) -
            (roof[i][1] - bottom[i][1]) * (bottom[j][0] - bottom[i][0]) <
          0
        )
          face(
            g,
            [bottom[i], bottom[j], roof[j], roof[i]],
            i % 2 ? "#1d3247" : "#112237",
          );
      }
    }
    face(g, roof, ["#3e5268", "#34475e", "#273c53", "#4a5a6d"][variant]);
    if (size > 25) {
      g.strokeStyle = "#7d92ad";
      g.lineWidth = 0.9;
      g.stroke();
      const middle = mix(roof[0], roof[2], 0.5);
      face(
        g,
        roof.map((q) => mix(q, middle, 0.64)),
        "#627790",
      );
    }
    return;
  }
  for (const part of model) {
    if (part.lod > lod) continue;
    const vertices = part.v.map(([u, v, h]) =>
      p(mix(mix(a, c, u), mix(e, d, u), v), z * h),
    );
    const m = part.material;
    for (const f of part.f) {
      const [i, j, l, r] = f;
      const top = part.v[i][2] === part.v[j][2];
      const points = [vertices[i], vertices[j], vertices[l], vertices[r]];
      const [q, t, b2, u] = points;
      if (
        !top &&
        (t[0] - q[0]) * (u[1] - q[1]) - (t[1] - q[1]) * (u[0] - q[0]) >= 0
      )
        continue;
      const shade = top ? 2 : i === 2 || i === 3 ? 0 : 1;
      const surface = m === "pool" && b.tone < 0.8 ? "solar" : m;
      face(g, points, colors[surface][shade]);
      if (top) {
        if (lod || size > 14) {
          if (surface === "solar" && size > 30) {
            for (let u = 0.18; u < 1; u += 0.18) {
              g.beginPath();
              g.moveTo(...mix(q, points[3], u));
              g.lineTo(...mix(t, b2, u));
              g.strokeStyle = "#7090b2a3";
              g.lineWidth = 0.56;
              g.stroke();
            }
            face(g, points, "#203f611f");
          }
          g.strokeStyle = "#bccfee40";
          g.lineWidth = Math.min(1.35, 0.4 + k * 0.36);
          g.stroke();
          if (
            m === "concrete" ||
            m === "plaster" ||
            m === "balcony" ||
            m === "stone"
          ) {
            const center = mix(q, b2, 0.5);
            const inset = points.map((v) => mix(v, center, 0.085));
            face(g, inset, "#0b192c48");
            if (lod) {
              g.strokeStyle = "#0b1c318c";
              g.lineWidth = Math.min(1.7, k * 0.9);
              g.stroke();
              face(g, [q, t, inset[1], inset[0]], "#b8cee380");
            }
          }
        }
      } else if (
        (m === "glass" ||
          m === "plaster" ||
          m === "stone" ||
          m === "balcony") &&
        lengthOf(q, t) > 3 &&
        lengthOf(t, b2) > 4
      ) {
        const rows = Math.max(
          1,
          Math.min(15, Math.round(((part.v[j][2] - part.v[i][2]) * z) / 3.8)),
        );
        const columns = Math.max(
          2,
          Math.min(
            15,
            Math.round(
              lengthOf(b.poly[i], b.poly[(i + 1) % 4]) /
                (m === "glass" ? 3 : 4.4),
            ),
          ),
        );
        const opacity = g.globalAlpha;
        g.globalAlpha *= Math.min(1, 0.15 + size / 68);
        windows(g, points, facade(m, shade, variant), columns, rows);
        g.globalAlpha = opacity;
        if (lod) {
          const shadow = g.createLinearGradient(...t, ...q);
          shadow.addColorStop(0, "#a6dafa0a");
          shadow.addColorStop(1, "#030d21a3");
          g.fillStyle = shadow;
          g.fill();
        }
      }
    }
  }
}
