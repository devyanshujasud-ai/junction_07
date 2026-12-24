import type { View } from "./city";

// Reuse the last finished city during zoom. For fixed pitch and bearing,
// the ground projection along each screen row is a simple scale and offset.
// Sample into a viewport-sized canvas so perspective never expands a DOM layer.
export function zoomPreview(
  source: HTMLCanvasElement,
  target: HTMLCanvasElement,
  from: View,
  to: View,
  drawEdges: () => void,
) {
  const w = target.clientWidth,
    h = target.clientHeight;
  if (!w || !h || !source.width || !source.height) return false;
  const c = Math.cos(to.pitch),
    s = Math.sin(to.pitch);
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const x0 = (dx * Math.cos(to.rot) - dy * Math.sin(to.rot)) * from.k;
  const y0 = (dx * Math.sin(to.rot) + dy * Math.cos(to.rot)) * from.k;
  const ratio = from.k / to.k;
  function row(y: number) {
    const offset = y - to.cy;
    const depth = c + (offset * s) / to.focal;
    const oldY = y0 * depth + ratio * offset;
    const denom = depth - (oldY * s) / from.focal;
    return {
      y: from.cy + (c * oldY) / denom,
      x: from.cx + (x0 * depth - ratio * c * to.cx) / denom,
      width: (w * c * ratio) / denom,
      denom,
    };
  }
  const top = row(0),
    bottom = row(h);
  if (!(top.denom > 0 && bottom.denom > 0 && bottom.y > top.y)) return false;
  const covers = (r: ReturnType<typeof row>) =>
    r.x >= -0.001 && r.x + r.width <= w + 0.001;
  if (top.y < -0.001 || bottom.y > h + 0.001 || !covers(top) || !covers(bottom))
    drawEdges();
  if (target.width !== source.width) target.width = source.width;
  if (target.height !== source.height) target.height = source.height;
  const g = target.getContext("2d")!;
  const sx = source.width / w,
    sy = source.height / h;
  g.setTransform(1, 0, 0, 1, 0, 0);
  const step = Math.max(1, Math.round(4 * sy));
  let start = top;
  for (let y = 0; y < target.height; y += step) {
    const end = Math.min(y + step, target.height);
    const next = row(end / sy);
    const mid = row((y + end) / (2 * sy));
    if (next.y > 0 && start.y < h)
      g.drawImage(
        source,
        mid.x * sx,
        start.y * sy,
        mid.width * sx,
        (next.y - start.y) * sy,
        0,
        y,
        target.width,
        end - y,
      );
    start = next;
  }
  return true;
}
