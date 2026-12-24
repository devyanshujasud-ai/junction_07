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
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Texture = HTMLCanvasElement | OffscreenCanvas;
function textureCanvas() {
  return typeof document === "undefined"
    ? new OffscreenCanvas(1, 1)
    : document.createElement("canvas");
}
const colors: Record<string, [string, string, string]> = {
  plaster: ["#efe9dc", "#a5b3bc", "#deded7"],
  glass: ["#91bfd1", "#4e819c", "#c6dbe0"],
  stone: ["#e5c6ac", "#b29282", "#dfcabb"],
  balcony: ["#e4e1da", "#90a4af", "#e8ebe8"],
  trim: ["#ffffff", "#bbc6cd", "#fafaf5"],
  concrete: ["#dfdfdb", "#9daeb6", "#d5dadb"],
  steel: ["#9daebb", "#637689", "#b8c4cb"],
  vent: ["#23344b", "#172335", "#111e31"],
  tile: ["#c98669", "#ae6653", "#d68d68"],
  solar: ["#153249", "#132637", "#183c56"],
  pool: ["#265368", "#192a41", "#22949c"],
  crown: ["#7fdbff", "#53b0e7", "#4d7183"],
};
const atlas = new Map<string, Texture>();
// A shared material atlas avoids emitting hundreds of individual faces for the
// panes, spandrels, railing shadows and mullions on every instance.
function facade(
  material: string,
  shade: number,
  variant: number,
  distant: boolean,
) {
  const key = material + shade + variant + (distant ? "-small" : "");
  const cached = atlas.get(key);
  if (cached) return cached;
  const c = textureCanvas();
  c.width = 384;
  c.height = 384;
  const ctx = c.getContext("2d") as
    CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const glass = material === "glass",
    balcony = material === "balcony";
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  rect(0, 0, 384, 384, colors[material][shade]);
  // Keep the same finish on all faces of a building.
  if (!glass) {
    rect(
      0,
      0,
      384,
      384,
      ["#f4b16a42", "#fff9ec66", "#6a9ea33d", "#b0694738"][variant],
    );
  }
  const rng = (x: number, y: number) =>
    Math.abs(Math.sin((x + 13) * (y + 7) + variant * 100) * 1029) % 1;
  for (let y = 0; y < 384; y += 24) {
    rect(0, y, 384, 4, "#09162b44");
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
            ? "#8ebbd0"
            : "#377393"
          : r > 0.67
            ? "#63879b"
            : "#294960";
      const w = glass ? 22 : balcony ? 17 : 13,
        h = glass ? 20 : balcony ? 16 : 12;
      const a = x + (24 - w) / 2;
      rect(a - 1, y + 3, w + 2, h + 1, "#596f80");
      rect(a, y + 4, w, h - 1, col);
      rect(a + w * 0.56, y + 4, 1.4, h, "#0a192999");
      rect(a, y + 4, w, 2, "#07111f55");
      if (!lit) {
        rect(a, y + 4, w, 3, "#102d4399");
        rect(a, y + 7, w * 0.48, h - 4, "#d8f4ff40");
        if (r > 0.84) rect(a, y + 4, w, h * 0.5, "#f6ebceaa");
      }
      if (lit) rect(a - 3, y, 21, 23, "#ffc57317");
      if (!glass && !balcony) rect(a - 1, y + 16, w + 2, 1.6, "#90aac799");
    }
    if (balcony) {
      rect(0, y + 14, 384, 7, "#132237bf");
      for (let bar = 0; bar < 384; bar += 5) {
        rect(bar, y + 14, 1, 7, "#f3f5f6aa");
      }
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
  if (shade) rect(0, 0, 384, 384, "#253f5c55");
  // Prefilter individual window panes before drawing distant facades.
  if (distant) {
    const small = textureCanvas();
    small.width = small.height = 96;
    const context = small.getContext("2d") as
      CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    context.imageSmoothingQuality = "high";
    context.drawImage(c, 0, 0, 96, 96);
    atlas.set(key, small);
    return small;
  }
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
  texture: Texture,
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
  const tile = texture.width / 16;
  g.drawImage(
    texture,
    0,
    0,
    (columns + 1) * tile,
    (rows + 1) * tile,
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
  const lod = detail && size >= 42 ? 2 : detail && size >= 20 ? 1 : 0;
  const variant = Math.floor(b.tone * 4);
  if (!pitched || size < 12 || !detail) {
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
            i % 2 ? "#acbac3" : "#879bae",
          );
      }
    }
    face(g, roof, ["#d9dede", "#d7d1c5", "#bdced8", "#e4dfd6"][variant]);
    if (size > 25) {
      g.strokeStyle = "#7d92ad";
      g.lineWidth = 0.9;
      g.stroke();
      const middle = mix(roof[0], roof[2], 0.5);
      face(
        g,
        roof.map((q) => mix(q, middle, 0.64)),
        "#f5f6f4",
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
            face(g, inset, "#0b192c2c");
            if (lod) {
              g.strokeStyle = "#0b1c318c";
              g.lineWidth = Math.min(1.7, k * 0.9);
              g.stroke();
              face(g, [q, t, inset[1], inset[0]], "#fff6dfce");
              // Parapet shadow and expansion joints on large roof slabs.
              face(
                g,
                [
                  inset[3],
                  inset[2],
                  mix(inset[2], center, 0.13),
                  mix(inset[3], center, 0.13),
                ],
                "#22334945",
              );
              if (lod === 2 && lengthOf(q, t) > 35) {
                g.beginPath();
                for (const fraction of [0.25, 0.5, 0.75]) {
                  g.moveTo(...mix(inset[0], inset[1], fraction));
                  g.lineTo(...mix(inset[3], inset[2], fraction));
                  g.moveTo(...mix(inset[0], inset[3], fraction));
                  g.lineTo(...mix(inset[1], inset[2], fraction));
                }
                g.strokeStyle = "#43526349";
                g.lineWidth = 0.65;
                g.stroke();
              }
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
        g.globalAlpha *= Math.min(1, 0.45 + size / 52);
        windows(g, points, facade(m, shade, variant, size < 65), columns, rows);
        g.globalAlpha = opacity;
        if (lod) {
          const shadow = g.createLinearGradient(...t, ...q);
          shadow.addColorStop(0, "#a6dafa0a");
          shadow.addColorStop(1, "#36506c40");
          g.fillStyle = shadow;
          g.fill();
        }
      }
    }
  }
}
