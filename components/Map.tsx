"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Map as GLMap } from "maplibre-gl";
import {
  Box,
  Layers3,
  LocateFixed,
  Minus,
  Plus,
  TrainFront,
  MapPin,
  SquareParking,
  Ban,
  Compass,
  ChevronRight,
  Navigation,
  RotateCcw,
} from "lucide-react";
import { anchor, walkRoute, parkingLine } from "@/lib/network";
import { zoomPreview } from "@/lib/zoomPreview";
import { paint, projection, streets, type View } from "@/lib/city";
import { useGrid, info, matches } from "@/lib/store";
import {
  centers,
  clamp,
  type Point,
  type ParkingLane,
  type Destination,
} from "@/lib/data";
import Link from "next/link";

const rad = Math.PI / 180;
type Camera = { x: number; y: number; k: number; rot: number; pitch: number };
type Controls = {
  go: (to: Partial<Camera>, duration?: number) => void;
  home: () => void;
};
const initial: View = {
  cx: 0,
  cy: 0,
  x: 0,
  y: 0,
  rot: -17 * rad,
  pitch: 51 * rad,
  k: 1,
  focal: 1200,
};
type Props = {
  mini?: boolean;
  lane?: ParkingLane;
  preview?: boolean;
  destination?: Destination;
};
export default function CityMap({ mini, lane, preview, destination }: Props) {
  const s = useGrid(),
    dest = destination || s.dest,
    area = dest.area;
  const [view, setView] = useState(initial),
    [engine, setEngine] = useState(""),
    [layers, setLayers] = useState(false),
    [transit, setTransit] = useState(true),
    [note, setNote] = useState(""),
    [location, setLocation] = useState<{ p: Point; area: string }>();
  const selected =
    lane || s.lanes.find((l) => l.area === area && l.id === s.selected);
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    motion = useRef<HTMLCanvasElement>(null),
    controls = useRef<Controls>(null);
  const city = useMemo(() => streets(area), [area]);
  const project = projection(view);
  const destinationPoint = useMemo(
    () => anchor(area, dest.p).point,
    [area, dest],
  );
  const selectedPoint = selected?.p;
  const walk = useMemo(
    () =>
      selectedPoint ? walkRoute(area, destinationPoint, selectedPoint) : [],
    [area, destinationPoint, selectedPoint],
  );

  const hasLane = !!lane,
    hasSelection = !!selected;
  const fx = selected?.p[0] ?? dest.p[0],
    fy = selected?.p[1] ?? dest.p[1];
  useEffect(() => {
    const el = host.current!;
    let map: GLMap | undefined,
      initialized = false,
      dead = false,
      raf = 0,
      animation = 0,
      gl = false;
    const [lng, lat] = centers[area],
      meters = 40075016.7 * Math.cos(lat * rad),
      lonStep = 360 / meters,
      latStep = 360 / 40075016.7;
    const base = () => {
      const w = el.clientWidth,
        h = el.clientHeight,
        small = w <= 740;
      const left = mini || small ? 0 : w < 1050 ? 340 : 395;
      const top = mini ? 0 : small ? 130 : 90,
        bottom = mini ? 0 : small ? Math.min(305, h * 0.4) : 128;
      return {
        ...initial,
        k: mini
          ? hasLane
            ? 1.45
            : 0.41
          : clamp(
              Math.min(
                (w - left) / (small ? 760 : 1000),
                (h - top - bottom) / (small ? 540 : 626),
              ),
              1.72,
              0.47,
            ),
        cx: (w + left) / 2 - (small && !mini ? 10 : 0),
        cy: (h + top - bottom) / 2 - (mini || small ? 0 : 26),
        focal: h * 1.5,
      };
    };
    let cam = base();
    const show = () => {
      if (!dead) setView({ ...cam });
    };
    const getPos = (x: number, y: number): Point => [
      lng + x * lonStep,
      lat - y * latStep,
    ];
    const zoom = (k: number) => Math.log2((k * meters) / 512);
    const sync = () => {
      if (dead || !gl || !map) return;
      const pos = map.getCenter(),
        b = base();
      cam = {
        ...b,
        x: (pos.lng - lng) / lonStep,
        y: (lat - pos.lat) / latStep,
        k: (512 * 2 ** map.getZoom()) / meters,
        rot: -map.getBearing() * rad,
        pitch: map.getPitch() * rad,
        focal: map.transform.cameraToCenterDistance,
      };
      show();
    };
    const go: Controls["go"] = (to, duration = 520) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        duration = 0;
      cancelAnimationFrame(animation);
      const target = { ...cam, ...to };
      target.k = clamp(target.k, 5, 0.37);
      target.x = clamp(target.x, 780, -780);
      target.y = clamp(target.y, 780, -780);
      if (gl && map) {
        map.easeTo({
          center: getPos(target.x, target.y),
          zoom: zoom(target.k),
          pitch: target.pitch / rad,
          bearing: -target.rot / rad,
          duration,
        });
        return;
      }
      if (!duration) {
        cam = target;
        show();
        return;
      }
      if (!gl && !initialized) {
        cam = target;
        show();
        return;
      }
      const start = performance.now(),
        from = cam;
      function frame(t: number) {
        const n = 1 - (1 - clamp((t - start) / duration, 1)) ** 3;
        cam = { ...from };
        for (const key of ["x", "y", "k", "pitch", "rot"] as const)
          cam[key] = from[key] + (target[key] - from[key]) * n;
        show();
        if (n < 1) animation = requestAnimationFrame(frame);
      }
      animation = requestAnimationFrame(frame);
    };
    controls.current = { go, home: () => go(base()) };
    const resize = () => {
      const b = base();
      const changed = cam.cx !== b.cx || cam.cy !== b.cy;
      cam = { ...cam, cx: b.cx, cy: b.cy, focal: b.focal };
      if (map && gl) {
        map.resize();
        map.setPadding({
          left: Math.max(0, b.cx * 2 - el.clientWidth),
          right: Math.max(0, el.clientWidth - b.cx * 2),
          top: Math.max(0, b.cy * 2 - el.clientHeight),
          bottom: Math.max(0, el.clientHeight - b.cy * 2),
        });
        sync();
      } else show();
      if (changed) go({ k: b.k }, 0);
    };
    const obs = new ResizeObserver(resize);
    obs.observe(el);
    const pointers = new Map<number, Point>();
    function down(e: PointerEvent) {
      if (gl) return;
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
    }
    function up(e: PointerEvent) {
      pointers.delete(e.pointerId);
    }
    function move(e: PointerEvent) {
      const old = pointers.get(e.pointerId);
      if (!old || gl) return;
      const other = Array.from(pointers.entries()).find(
        ([id]) => id !== e.pointerId,
      )?.[1];
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (other) {
        go(
          {
            k:
              (cam.k * Math.hypot(e.clientX - other[0], e.clientY - other[1])) /
              Math.max(1, Math.hypot(old[0] - other[0], old[1] - other[1])),
          },
          0,
        );
        return;
      }
      const dx = (e.clientX - old[0]) / cam.k,
        dy = (e.clientY - old[1]) / cam.k / Math.cos(cam.pitch),
        c = Math.cos(cam.rot),
        b = Math.sin(cam.rot);
      if (e.buttons === 2 || e.shiftKey) go({ rot: cam.rot + dx * 0.008 }, 0);
      else go({ x: cam.x - c * dx - b * dy, y: cam.y + b * dx - c * dy }, 0);
    }
    function wheel(e: WheelEvent) {
      if (!gl) {
        e.preventDefault();
        go({ k: cam.k * Math.exp(-e.deltaY * 0.0015) }, 0);
      }
    }
    function context(e: Event) {
      e.preventDefault();
    }
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("contextmenu", context);
    function fallback() {
      initialized = true;
      gl = false;
      if (!dead) setEngine("Canvas");
    }
    async function init() {
      if (
        new URLSearchParams(window.location.search).has("fallback") ||
        !window.WebGL2RenderingContext
      ) {
        fallback();
        return;
      }
      try {
        const { Map } = await import("maplibre-gl");
        if (dead) return;
        const b = base();
        map = new Map({
          container: el,
          style: {
            version: 8,
            sources: {},
            layers: [
              {
                id: "base",
                type: "background",
                paint: { "background-color": "#ffffff" },
              },
            ],
          },
          center: getPos(cam.x, cam.y),
          zoom: zoom(cam.k),
          pitch: cam.pitch / rad,
          bearing: -cam.rot / rad,
          attributionControl: false,
          minZoom: zoom(0.37),
          maxZoom: zoom(5),
          maxPitch: 57,
          renderWorldCopies: false,
          canvasContextAttributes: { antialias: false },
        });
        map.on("move", () => {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(sync);
        });
        map.on("moveend", () => {
          sync();
          if (Math.max(Math.abs(cam.x), Math.abs(cam.y)) > 790) go({});
        });
        map.on("webglcontextlost", fallback);
        gl = true;
        cam.cx = b.cx;
        resize();
        setEngine("MapLibre");
      } catch {
        fallback();
      }
    }
    init();
    return () => {
      dead = true;
      gl = false;
      obs.disconnect();
      map?.remove();
      cancelAnimationFrame(animation);
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("contextmenu", context);
    };
  }, [area, mini, hasLane]);
  useEffect(() => {
    if (hasSelection) {
      const span = Math.hypot(fx - dest.p[0], fy - dest.p[1]);
      const available =
        window.innerWidth <= 740
          ? window.innerWidth * 0.68
          : Math.min(window.innerWidth - 395, window.innerHeight - 240) * 0.75;
      controls.current?.go({
        x: mini ? fx : (fx + dest.p[0]) / 2,
        y: mini ? fy : (fy + dest.p[1]) / 2,
        k: mini
          ? 1.45
          : Math.min(
              available / Math.max(1, span),
              window.innerWidth <= 740 ? 1 : 1.45,
            ),
      });
    } else if (fx || fy) controls.current?.go({ x: fx, y: fy });
    else controls.current?.home();
  }, [fx, fy, hasSelection, mini, dest, area]);
  const lanes = lane
    ? [lane]
    : s.lanes.filter(
        (l) =>
          l.area === area && (preview || matches(s, l) || s.selected === l.id),
      );
  const traces = lanes.map((l) => parkingLine(area, l.p, l.vertical));
  // Only repaint the city when geometry changes, not on every simulation tick.
  const traceKey = JSON.stringify(mini ? traces : [...traces, walk]);

  const previous = useRef<View>(null);
  const settled = useRef<View>(null);
  const wider = useRef<{ image: HTMLCanvasElement; view: View } | null>(null);
  useLayoutEffect(() => {
    wider.current = null;
    settled.current = null;
  }, [city, area, s.traffic, transit, traceKey]);
  useLayoutEffect(() => {
    if (!view.cx) return;
    const moving = previous.current && previous.current !== view;
    previous.current = view;
    const base = canvas.current!,
      overlay = motion.current!;
    const corridors: Point[][] = JSON.parse(traceKey);
    const render = (full: boolean) =>
      paint(
        full ? base : overlay,
        city,
        view,
        area,
        s.traffic,
        transit,
        full,
        corridors,
      );
    const from = settled.current;
    const zooming =
      from &&
      from.k !== view.k &&
      from.cx === view.cx &&
      from.cy === view.cy &&
      from.pitch === view.pitch &&
      from.rot === view.rot &&
      from.focal === view.focal;
    const finish = () => {
      // Keep one wider frame for a reverse zoom, never a stack of canvases.
      if (
        zooming &&
        from.k < view.k &&
        (!wider.current || wider.current.view.k > from.k)
      ) {
        const image = wider.current?.image ?? document.createElement("canvas");
        image.width = base.width;
        image.height = base.height;
        image.getContext("2d")!.drawImage(base, 0, 0);
        wider.current = { image, view: from };
      } else if (!zooming || (wider.current && view.k <= wider.current.view.k))
        wider.current = null;
      overlay.style.transition = zooming ? "opacity 120ms ease-out" : "none";
      render(true);
      settled.current = view;
      overlay.style.opacity = "0";
    };
    if (!moving || !from) {
      finish();
      return;
    }
    const wide = zooming && view.k < from.k ? wider.current : null;
    if (
      !zooming ||
      !zoomPreview(wide?.image ?? base, overlay, wide?.view ?? from, view, () =>
        render(false),
      )
    )
      render(false);
    overlay.style.transition = "none";
    overlay.style.opacity = "1";
    const id = setTimeout(finish, 110);
    return () => clearTimeout(id);
  }, [view, city, area, s.traffic, transit, traceKey]);
  useEffect(() => {
    if (!layers) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLayers(false);
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [layers]);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(""), 4400);
    return () => clearTimeout(timer);
  }, [note]);
  function locate() {
    const fail = () =>
      setNote("Location unavailable. Showing the demo position.");
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const x = (coords.longitude - centers[area][0]) * 103900,
          y = (centers[area][1] - coords.latitude) * 111320;
        if (Math.max(Math.abs(x), Math.abs(y)) > 750) {
          setNote("Outside this demo area. Showing the demo position.");
          return;
        }
        setLocation({ p: [x, y], area });
        controls.current?.go({ x, y });
      },
      fail,
      { timeout: 5000 },
    );
  }
  const pos = (q: Point) => {
    const [left, top] = project(q);
    return { left, top };
  };
  const station = area === "Sitabuldi";
  const [dx, dy] = project(
    destinationPoint,
    view.pitch > 0.01 && station && dest.name.startsWith("Sitabuldi Metro")
      ? 18
      : 0,
  );
  const pathFor = (i: number) =>
    traces[i].map((q) => project(q).join(",")).join(" ");
  return (
    <div
      className={"city " + (mini ? "mini" : "") + (view.k < 0.7 ? " far" : "")}
      aria-label="Interactive simulated parking map"
      data-engine={engine}
    >
      <div
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        ref={host}
      />
      <canvas
        className="absolute inset-0 size-full pointer-events-none"
        ref={canvas}
      />
      <canvas
        aria-hidden="true"
        className="absolute inset-0 size-full pointer-events-none"
        ref={motion}
      />
      {view.cx > 0 && (
        <>
          <svg
            className="absolute inset-0 size-full pointer-events-none"
            aria-hidden="true"
          >
            {selected && !mini && (
              <g>
                {["#ffffff", "#0758a5", "#fff"].map((color, i) => (
                  <polyline
                    key={color}
                    points={walk
                      .map((q) => project(q as Point).join(","))
                      .join(" ")}
                    stroke={color}
                    strokeWidth={[10, 6, 2][i]}
                    strokeLinecap="round"
                    fill="none"
                    strokeLinejoin="round"
                    className={i === 2 ? "dash" : ""}
                  />
                ))}
              </g>
            )}
            {lanes.map((l, index) => {
              const c = info(s, l).color;
              return (
                <g key={l.id} fill="none" stroke={c} strokeLinecap="round">
                  <polyline
                    points={pathFor(index)}
                    strokeWidth={12}
                    opacity=".25"
                  />
                  <polyline points={pathFor(index)} strokeWidth={5} />
                  <polyline
                    points={pathFor(index)}
                    strokeWidth={20}
                    strokeOpacity="0"
                    className="pointer-events-stroke cursor-pointer"
                    onClick={() => {
                      if (mini)
                        setNote(
                          l.name + " · " + info(s, l).free + " available",
                        );
                      else s.patch({ selected: l.id });
                    }}
                  />
                </g>
              );
            })}
          </svg>
          {!mini && (
            <>
              <div
                className="you"
                style={pos(location?.area === area ? location.p : [-82, 93])}
                title={
                  location?.area === area
                    ? "Your approximate position"
                    : "Demo position"
                }
              />
              <div className="station" style={{ left: dx, top: dy }}>
                <span>
                  {station && dest.name.startsWith("Sitabuldi Metro") ? (
                    <TrainFront size={21} />
                  ) : (
                    <MapPin size={20} />
                  )}
                </span>
                <b>
                  {station && dest.name.startsWith("Sitabuldi Metro") ? (
                    <>
                      Sitabuldi
                      <br />
                      Interchange
                    </>
                  ) : (
                    dest.name
                  )}
                </b>
              </div>
            </>
          )}
          {lanes.map((l) => {
            const i = info(s, l),
              on = selected?.id === l.id;
            return (
              <button
                key={l.id}
                className={
                  "mapPin " +
                  (on ? "focused " : "") +
                  (preview ? "previewPin" : "")
                }
                style={{ ...pos(l.p), backgroundColor: i.color }}
                aria-label={l.name + " · " + i.free + " spaces"}
                title={l.name + " · " + i.reason}
                onClick={() => {
                  if (preview) setNote(l.name + " · " + i.free + " available");
                  else if (lane) setNote("Simulated entrance · " + lane.name);
                  else {
                    s.patch({ selected: s.selected === l.id ? "" : l.id });
                  }
                }}
              >
                {i.status === "Open" ? (
                  <>
                    <SquareParking size={17} strokeWidth={2.5} />
                    <strong>{i.free}</strong>
                  </>
                ) : (
                  <Ban size={16} />
                )}
                {lane && <b>Entrance</b>}
              </button>
            );
          })}
        </>
      )}
      <div className="tools">
        {!mini && (
          <>
            <button
              className="compass"
              aria-label="Reset north"
              onClick={() => controls.current?.go({ rot: 0 })}
            >
              <span style={{ transform: "rotate(" + view.rot + "rad)" }}>
                N<i />
              </span>
            </button>
            <button
              aria-label="Map layers"
              title="Map layers"
              className={layers ? "lit" : ""}
              onClick={() => setLayers(!layers)}
            >
              <Layers3 />
            </button>
            {layers && (
              <div className="mapOptions panel">
                <b>Map layers</b>
                {[
                  ["Metro corridors", transit],
                  ["Traffic simulation", s.traffic],
                ].map(([label, checked], i) => (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={!!checked}
                      onChange={() =>
                        i
                          ? s.patch({ traffic: !s.traffic })
                          : setTransit(!transit)
                      }
                    />
                    {label}
                  </label>
                ))}
                <button
                  onClick={() => controls.current?.go({ rot: view.rot + 0.52 })}
                >
                  <Compass size={16} /> Rotate 30°
                </button>
                <button
                  onClick={() => {
                    s.patch({ selected: "" });
                    controls.current?.home();
                    setLayers(false);
                  }}
                >
                  <RotateCcw size={16} />
                  Reset view
                </button>
              </div>
            )}
          </>
        )}
        <button
          className={view.pitch > 0.1 ? "lit dimension" : "dimension"}
          onClick={() =>
            controls.current?.go({ pitch: view.pitch > 0.1 ? 0 : 51 * rad })
          }
          title="Toggle 2D and 3D"
        >
          <Box size={19} />
          {view.pitch > 0.1 ? "3D" : "2D"}
        </button>
        <div className="zoom">
          <button
            aria-label="Zoom in"
            onClick={() => controls.current?.go({ k: view.k * 1.28 }, 280)}
          >
            <Plus />
          </button>
          <button
            aria-label="Zoom out"
            onClick={() => controls.current?.go({ k: view.k / 1.28 }, 280)}
          >
            <Minus />
          </button>
        </div>
        {!mini && (
          <button
            aria-label="Current location"
            title="Current location"
            onClick={locate}
          >
            <LocateFixed />
          </button>
        )}
      </div>
      {selected && !mini && (
        <Link href={"/lane/" + selected.id} className="routeCallout panel">
          <Navigation size={17} />
          <span>
            <strong>{selected.name}</strong>
            <small>Simulated walk · ~{info(s, selected).d} m</small>
          </span>
          <ChevronRight size={18} />
        </Link>
      )}
      {note && <div className="mapNote panel">{note}</div>}
      <small className="attribution">
        {engine} · GalliGrid schematic · Simulated parking
      </small>
    </div>
  );
}
