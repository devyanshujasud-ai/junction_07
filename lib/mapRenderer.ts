import { paint, streets, type View, type City } from "./city";
import type { Area, Point } from "./data";

export type Frame = {
  area: Area;
  view: View;
  traffic: boolean;
  transit: boolean;
  paths: Point[][];
  width: number;
  height: number;
  ratio: number;
  margin: number;
};

// Ground-plane projection in homogeneous CSS coordinates. Reuse the last
// full-resolution image between renders while the camera is moving.
function plane(v: View) {
  const matrix = new DOMMatrix();
  matrix.m22 = Math.cos(v.pitch);
  matrix.m24 = -Math.sin(v.pitch) / v.focal;
  return new DOMMatrix()
    .translate(v.cx, v.cy)
    .multiply(matrix)
    .scale(v.k)
    .rotate((v.rot * 180) / Math.PI)
    .translate(-v.x, -v.y);
}

// Checking only the inverse leaves the far side of the canvas free to
// cross the perspective horizon. Bound the whole layer before compositing.
function safePreview(change: DOMMatrix, { width, height, margin }: Frame) {
  const back = change.inverse();
  for (const x of [0, width]) {
    for (const y of [0, height]) {
      const corner = change.transformPoint({
        x: x === 0 ? -margin : width + margin,
        y: y === 0 ? -margin : height + margin,
      });
      if (!(
        corner.w >= 0.5 &&
        Math.abs(corner.x / corner.w - width / 2) <= width + margin &&
        Math.abs(corner.y / corner.w - height / 2) <= height + margin
      ))
        return false;

      // The cached image must still cover every corner of the viewport.
      const q = back.transformPoint({ x, y });
      if (!(
        q.w > 0 &&
        q.x / q.w >= -margin &&
        q.x / q.w <= width + margin &&
        q.y / q.w >= -margin &&
        q.y / q.w <= height + margin
      ))
        return false;
    }
  }
  return true;
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  area: Area,
  present: (view: View) => void,
) {
  const host = canvas.parentElement!;
  let displayed: Frame | undefined;
  let pendingPreview = 0;
  canvas.style.transformOrigin = "0 0";
  function preview(next: View) {
    const frame = displayed;
    if (!frame || frame.view === next) {
      canvas.style.transform = "";
      present(next);
      return;
    }
    const inverse = plane(frame.view).inverse();
    const { margin } = frame;
    // Limit motion to the rendered border so fast swipes never reveal empty edges.
    let lo = 0,
      hi = 1,
      cameraToShow = frame.view,
      transform = "";
    for (let i = 0; i < 10; i++) {
      const t = i === 0 ? 1 : (lo + hi) / 2;
      const camera = { ...next };
      for (const key of ["x", "y", "k", "rot", "pitch"] as const)
        camera[key] = frame.view[key] + (next[key] - frame.view[key]) * t;
      const change = plane(camera).multiply(inverse);
      if (safePreview(change, frame)) {
        lo = t;
        cameraToShow = camera;
        transform = new DOMMatrix()
          .translate(margin, margin)
          .multiply(change)
          .translate(-margin, -margin)
          .toString();
        if (t === 1) break;
      } else hi = t;
    }
    canvas.style.transform = transform;
    present(cameraToShow);
  }
  function size(margin: number) {
    canvas.style.inset = -margin + "px";
    canvas.style.width = canvas.style.height =
      "calc(100% + " + 2 * margin + "px)";
  }
  let worker: Worker | undefined, city: City | undefined;
  let view: View | undefined,
    options: Pick<Frame, "traffic" | "transit" | "paths">;
  let active: Frame | undefined,
    scheduled = 0,
    dirty = false;
  // Only one frame can be in flight. Sample the latest camera when the worker is free.
  function schedule() {
    dirty = true;
    if (view && !active && !scheduled) scheduled = requestAnimationFrame(draw);
  }
  function draw() {
    scheduled = 0;
    const width = host.clientWidth,
      height = host.clientHeight,
      ratio = window.devicePixelRatio;
    if (!view || !width || !height) return;
    dirty = false;
    if (worker) {
      active = {
        area,
        view,
        ...options,
        width,
        height,
        ratio,
        margin: Math.min(128, Math.ceil(width / 6)),
      };
      worker.postMessage(active);
    } else {
      city ??= streets(area);
      paint(
        canvas,
        city,
        view,
        area,
        options.traffic,
        options.transit,
        true,
        options.paths,
        width,
        height,
        ratio,
      );
      present(view);
    }
  }
  function fallback() {
    worker?.terminate();
    worker = undefined;
    displayed = undefined;
    size(0);
    canvas.style.transform = "";
    active = undefined;
    schedule();
  }
  if (typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined") {
    try {
      worker = new Worker(new URL("./map.worker.ts", import.meta.url));
      worker.onerror = fallback;
      worker.onmessageerror = fallback;
      worker.onmessage = ({ data: bitmap }: MessageEvent<ImageBitmap>) => {
        const frame = active!;
        active = undefined;
        // Commit overlays with the image they were projected against.
        if (
          frame.paths === options.paths &&
          frame.width === host.clientWidth &&
          frame.height === host.clientHeight
        ) {
          if (canvas.width !== bitmap.width) canvas.width = bitmap.width;
          if (canvas.height !== bitmap.height) canvas.height = bitmap.height;
          canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
          displayed = frame;
          size(frame.margin);
          cancelAnimationFrame(pendingPreview);
          pendingPreview = 0;
          preview(view!);
        }
        bitmap.close();
        if (dirty) schedule();
      };
    } catch {
      fallback();
    }
  }
  return {
    configure(traffic: boolean, transit: boolean, paths: Point[][]) {
      options = { traffic, transit, paths };
      schedule();
    },
    move(next: View) {
      view = next;
      // Wheel and pointer events can outpace the screen refresh rate.
      if (!pendingPreview)
        pendingPreview = requestAnimationFrame(() => {
          pendingPreview = 0;
          if (view && worker) preview(view);
        });
      schedule();
    },
    dispose() {
      cancelAnimationFrame(scheduled);
      cancelAnimationFrame(pendingPreview);
      worker?.terminate();
    },
  };
}
