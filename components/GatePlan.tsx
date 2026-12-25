"use client";
import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import {
  bayDepth,
  bayName,
  cars,
  center,
  exitPath,
  gateName,
  spacing,
  type Gate,
  type Pose,
  type Reason,
} from "@/lib/gates";

function Car({
  color,
  length = 4.35,
  width = 1.76,
}: {
  color: string;
  length?: number;
  width?: number;
}) {
  return (
    <g transform={`scale(${length / 4.35} ${width / 1.76})`}>
      <rect
        x="-2.13"
        y="-.74"
        width="4.38"
        height="1.78"
        rx=".47"
        fill="#101e32"
        opacity=".4"
      />
      <rect
        x="-2.16"
        y="-.86"
        width="4.32"
        height="1.72"
        rx=".44"
        fill={color}
        stroke="#192b42"
        strokeWidth=".065"
      />
      <path
        d="M-1.72 -.61L-1 -.7H.62L1.36 -.57V.57L.62 .7H-1L-1.72 .61Z"
        fill="#263e52"
      />
      <rect
        x="-1.11"
        y="-.55"
        width="1.86"
        height="1.1"
        rx=".17"
        fill={color}
      />
      <path d="M.84 -.56L1.25 -.43V.45Z" fill="#87b7d2" />
      <path d="M1.95 -.66v.35m0 .62v.35" stroke="#fff1ba" strokeWidth=".16" />
      <path d="M-2 -.58v.3m0 .56v.3" stroke="#df4856" strokeWidth=".13" />
    </g>
  );
}

function ExitCar({
  path,
  gate,
  run,
}: {
  path: Pose[];
  gate: Gate;
  run: number;
}) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!run) return;
    const start = performance.now();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    function step(t: number) {
      const f = reduced ? 1 : Math.min(1, Math.max(0, t - start) / 2600);
      setFrame(Math.round(f * (path.length - 1)));
      if (f < 1) raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [run, path.length]);
  const p = path[frame],
    car = cars[gate.car];
  return (
    <g
      transform={`translate(${p.x} ${p.y}) rotate(${p.angle}) translate(${(car.front - car.rear) / 2} 0)`}
    >
      <Car color="#16dac1" width={car.width} length={car.front + car.rear} />
    </g>
  );
}

function House({ slot }: { slot: number }) {
  const color = ["#ae7f65", "#6e8b98", "#b47b69", "#78948d", "#8d8b9f"][
    slot % 5
  ];
  return (
    <g transform={`translate(${center(slot)} 0)`}>
      <rect
        x="-2.67"
        y="-8"
        width="5.34"
        height="6.35"
        rx=".25"
        fill="#d6e2ce"
      />
      <rect
        x="-2.2"
        y="-7.7"
        width="4.9"
        height="4.5"
        rx=".15"
        fill="#26394b"
        opacity=".15"
      />
      <rect x="-2.45" y="-7.9" width="4.9" height="4.4" rx=".16" fill={color} />
      <path
        d="M-2.45 -3.5L-1.45 -5.65H1.45L2.45 -3.5Z"
        fill="#142f41"
        opacity=".19"
      />
      <path
        d="M-2.45 -7.9L-1.45 -5.65H1.45L2.45 -7.9Z"
        fill="white"
        opacity=".22"
      />
      <path
        d="M-1.45 -5.65H1.45"
        stroke="#fff"
        opacity=".46"
        strokeWidth=".11"
      />
      <rect x="-1.36" y="-3.5" width="2.72" height="1.96" fill="#e5e3da" />
      <circle cx="2.03" cy="-2.04" r=".85" fill="#28493a" opacity=".22" />
      <circle cx="1.96" cy="-2.25" r=".78" fill="#558562" />
      <circle cx="1.75" cy="-2.43" r=".49" fill="#86ae76" />
    </g>
  );
}

type PlanProps = {
  gate: Gate;
  showGate: boolean;
  capacity: number;
  gates: Gate[];
  zones: Map<number, Reason>;
  occupied: Set<number>;
  onSelect?: (n: number) => void;
  blocked?: number;
  target?: number;
  own?: number;
};
export default function GatePlan({
  gate,
  showGate,
  capacity,
  gates,
  zones,
  occupied,
  onSelect,
  blocked,
  target,
  own,
}: PlanProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [run, play] = useState(0);
  const { slot, road } = gate,
    path = exitPath(gate);
  const width = Math.ceil(capacity / 2) * spacing,
    height = road + 16;
  const x = center(slot);
  useEffect(() => {
    const el = scroller.current!;
    const centerGate = () => {
      el.scrollLeft = (x / width) * el.scrollWidth - el.clientWidth / 2;
    };
    centerGate();
    const observer = new ResizeObserver(centerGate);
    observer.observe(el);
    return () => observer.disconnect();
  }, [x, width]);
  const slots = Array.from({ length: capacity }, (_, i) => i);
  const facing = slot % 2 === 0 ? 1 : -1;
  const route = path.map((p) => p.x + "," + p.y).join(" ");
  const sweep = [
    ...path.map((p) => p.corners[1]),
    ...path.map((p) => p.corners[2]).reverse(),
  ]
    .map((p) => p.join(","))
    .join(" ");
  return (
    <section className="gsCard gsPlan">
      <div className="gsRow gsPlanHead">
        <div>
          <span className="gsKicker">Lane plan · {road} m wide</span>
          <h2>
            {showGate ? (
              <>
                {gateName(gate)}{" "}
                <span>
                  {gate.verified
                    ? "Protected"
                    : gates.some((q) => q.slot === slot)
                      ? "Pending review"
                      : "Preview"}
                </span>
              </>
            ) : (
              "Bay availability"
            )}
          </h2>
        </div>
        {showGate &&
          (blocked !== undefined ? (
            <span className="gsBadge gsAmber">Exit blocked</span>
          ) : (
            <button className="gsTest" onClick={() => play(run + 1)}>
              {run ? (
                <RotateCcw size={15} />
              ) : (
                <Play size={15} fill="currentColor" />
              )}
              {run ? "Replay exit" : "Test exit"}
            </button>
          ))}
      </div>
      <div
        className="gsScroll"
        ref={scroller}
        tabIndex={0}
        aria-label="Lane diagram. Scroll sideways to see more bays."
      >
        <svg
          style={{
            width: `max(100%, ${Math.ceil(capacity / 2) * 66}px)`,
            maxWidth: `${width * 22}px`,
          }}
          viewBox={`0 -8 ${width} ${height}`}
          aria-label="Schematic street with numbered bays and a simulated vehicle exit"
          role="group"
        >
          <defs>
            {["#ac3444", "#925503"].map((color, i) => (
              <pattern
                id={"hatch" + i}
                key={i}
                width=".6"
                height=".6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(35)"
              >
                <rect width=".6" height=".6" fill={color} />
                <path
                  d="M0 0V.6"
                  stroke={i ? "#ffd580" : "#ffacb6"}
                  strokeWidth=".25"
                />
              </pattern>
            ))}
            <marker
              id="gsArrow"
              markerWidth="4"
              markerHeight="4"
              refX="3"
              refY="2"
              orient="auto"
            >
              <path d="M0 0L4 2L0 4Z" fill="#5ffbe8" />
            </marker>
          </defs>
          <rect y="-8" width={width} height={height} fill="#e5ebdc" />
          <rect y="-1.5" width={width} height={road + 3} fill="#e1dfd5" />
          <rect width={width} height={road} fill="#394a5b" />
          <path
            d={`M0 ${road / 2}H${width}`}
            stroke="#cfd7da"
            opacity=".72"
            strokeDasharray="1.45 1.2"
            strokeWidth=".11"
          />
          {slots.map((n) => (
            <g
              key={n}
              transform={n % 2 ? `translate(0 ${road}) scale(1 -1)` : ""}
            >
              <House slot={n} />
              <rect
                x={center(n) - spacing / 2 + 0.1}
                y=".1"
                width={spacing - 0.2}
                height={bayDepth - 0.2}
                rx=".15"
                fill={
                  zones.has(n)
                    ? zones.get(n) === "Entrance"
                      ? "url(#hatch0)"
                      : "url(#hatch1)"
                    : occupied.has(n)
                      ? "#566474"
                      : "#286459"
                }
                stroke={target === n || own === n ? "#91fff0" : "#b8c6ce"}
                strokeWidth={target === n || own === n ? ".25" : ".055"}
              />
              {occupied.has(n) && !zones.has(n) && (
                <g transform={`translate(${center(n)} 1)`}>
                  <g
                    className={
                      !onSelect && n === target ? "gpMovedCar" : undefined
                    }
                  >
                    <Car
                      color={
                        !onSelect && n === target
                          ? "#ff5650"
                          : n === own
                            ? "#7de9ff"
                            : ["#fffaf0", "#91b3d2", "#9baac0", "#e4e8f1"][
                                n % 4
                              ]
                      }
                    />
                  </g>
                </g>
              )}
            </g>
          ))}
          {gates
            .filter((q) => q.slot !== slot)
            .map((q) => (
              <path
                key={q.slot}
                d={`M${center(q.slot) - q.width / 2} ${q.slot % 2 ? road + 1.4 : -1.4}h${q.width}`}
                stroke={q.verified ? "#007968" : "#d99b36"}
                strokeWidth=".27"
              />
            ))}
          {showGate && (
            <>
              {" "}
              <g
                transform={`translate(${x} ${slot % 2 ? road : 0}) scale(1 ${facing})`}
              >
                <rect
                  x={-gate.width / 2}
                  y="-6"
                  width={gate.width}
                  height="6"
                  fill="#fff3dc"
                />
                {[-1, 1].map((n) => (
                  <path
                    key={n}
                    d={`M${(n * gate.width) / 2} -5.7V-1.5`}
                    stroke="#ce600f"
                    strokeWidth=".22"
                  />
                ))}
              </g>
              <polygon points={sweep} fill="#38dbc8" opacity=".31" />
              <polyline
                points={route}
                fill="none"
                stroke="#5ffbe8"
                strokeDasharray=".34 .26"
                strokeWidth=".18"
                markerEnd="url(#gsArrow)"
              />
            </>
          )}
          {slots.map((n) => {
            const cx = center(n),
              y = n % 2 ? road + 0.77 : -0.77;
            const selected = showGate && slot === n,
              highlight = n === target || n === own;
            return (
              <g
                key={n}
                aria-label={"Bay " + bayName(n)}
                role={onSelect ? "button" : "img"}
                tabIndex={onSelect ? 0 : undefined}
                aria-pressed={onSelect ? selected : undefined}
                className="gsSlot"
                onClick={() => onSelect?.(n)}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault();
                    onSelect?.(n);
                  }
                }}
              >
                <rect
                  x={cx - spacing / 2 + 0.04}
                  y={n % 2 ? road - 2 : -3.5}
                  width={spacing - 0.08}
                  height="5.5"
                  fill="transparent"
                />
                <rect
                  x={cx - 1.62}
                  y={y - 0.65}
                  width="3.24"
                  height="1.3"
                  rx=".3"
                  fill={selected ? "#af4008" : highlight ? "#006a5a" : "#fff"}
                />
                <text
                  x={cx}
                  y={y + 0.36}
                  fontSize="1.03"
                  fontWeight="750"
                  textAnchor="middle"
                  fill={selected || highlight ? "white" : "#253e56"}
                >
                  {bayName(n)}
                </text>
              </g>
            );
          })}
          {showGate && (
            <g pointerEvents="none">
              <ExitCar
                key={String(blocked) + run}
                path={path}
                run={blocked === undefined ? run : 0}
                gate={gate}
              />
              {blocked !== undefined && (
                <g
                  transform={`translate(${center(blocked)} ${blocked % 2 ? road - 1 : 1})`}
                >
                  <Car color="#ff5650" />
                </g>
              )}
              <rect
                x={x - 2.33}
                y={slot % 2 ? road + 6.35 : -7.95}
                width="4.66"
                height="1.65"
                rx=".42"
                fill="#112f50"
              />
              <text
                x={x}
                y={slot % 2 ? road + 7.54 : -6.73}
                fill="#fff"
                textAnchor="middle"
                fontSize="1.05"
                fontWeight="700"
              >
                {gateName(gate)}
              </text>
            </g>
          )}
        </svg>
      </div>
      <div className="gsLegend">
        {["Unoccupied", "Occupied", "Entrance", "Keep clear", "Exit path"].map(
          (name, i) => (
            <span key={name}>
              <i
                style={{
                  background: [
                    "#286459",
                    "#9baac0",
                    "#ac3444",
                    "#c78219",
                    "#19b8a5",
                  ][i],
                }}
              />
              {name}
            </span>
          ),
        )}
      </div>
    </section>
  );
}
