"use client";
import { useState } from "react";
import { RotateCcw, ArrowRight, SlidersHorizontal } from "lucide-react";
import { useGrid, impact, info, metrics } from "@/lib/store";
import { scenario, type SimulationScenario } from "@/lib/data";
import { Page } from "./ui";
import { ImpactScene } from "./Scene";
const inputs: [keyof SimulationScenario, string, number, number][] = [
  ["demand", "Vehicle demand", 60, 300],
  ["lanes", "Participating lanes", 1, 36],
  ["capacity", "Available capacity", 20, 432],
  ["adoption", "Adoption", 0, 100],
  ["coverage", "Sensor coverage", 0, 100],
];
export default function Impact() {
  const s = useGrid(),
    c = s.scenario,
    [enabled, set] = useState(true),
    [index, replay] = useState(0);
  const areas = s.lanes.filter((l) => info(s, l).status === "Open"),
    m = metrics(s, areas);
  const v = impact(c);
  const values: [string, number, number, string][] = [
    ["Main-road parking", v.main, v.after, ""],
    ["Search time", 12, v.time, " min"],
    ["Side-lane use", v.beforeUtil, v.afterUtil, "%"],
  ];
  return (
    <Page
      label="Nagpur • Illustrative model"
      title="Congestion impact"
      action={
        <button className="btn" onClick={() => replay(index + 1)}>
          <RotateCcw size={16} />
          Replay
        </button>
      }
    >
      <div className="split impact">
        <div className="stack content-start">
          <div className="blockPanel stack">
            <div className="segments">
              {["Without GalliGrid", "With GalliGrid"].map((v, n) => (
                <button
                  key={v}
                  aria-pressed={enabled === !!n}
                  onClick={() => set(!!n)}
                >
                  {v}
                </button>
              ))}
            </div>
            <ImpactScene
              key={String(enabled) + index}
              enabled={enabled}
              main={enabled ? v.after : v.main}
              util={enabled ? v.afterUtil : v.beforeUtil}
              free={v.capacity - v.base - (enabled ? v.moved : 0)}
            />
            <div className="row">
              <b>{enabled ? v.after : v.main} on main road</b>
              <small>
                {v.base + (enabled ? v.moved : 0)} / {v.capacity} in lanes
              </small>
            </div>
          </div>
          <div className="stats three">
            {values.map(([name, a, b, unit], i) => (
              <div className="stat" key={name}>
                <small>{name}</small>
                <div className="flex items-center gap-2 my-2">
                  <b className={!enabled ? "text-cyan-300" : ""}>
                    {a}
                    {unit}
                  </b>
                  <ArrowRight size={14} />
                  <b className={enabled ? "text-cyan-300" : ""}>
                    {b}
                    {unit}
                  </b>
                </div>
                <span className="text-green-400">
                  {i === 2 ? "+" : ""}
                  {Math.round(((b - a) / (a || 1)) * 100)}%{" "}
                  {i === 2 ? "relative gain" : "change"}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="blockPanel stack">
          <h3>
            <SlidersHorizontal />
            Scenario controls
          </h3>
          {inputs.map(([key, label, min, max], i) => (
            <label className="field" key={key}>
              <span className="row">
                {label}
                <b>
                  {c[key]}
                  {i >= 3 ? "%" : ""}
                </b>
              </span>
              <input
                type="range"
                min={min}
                max={max}
                value={c[key]}
                onChange={(e) =>
                  s.patch({ scenario: { ...c, [key]: +e.target.value } })
                }
              />
            </label>
          ))}
          <small>
            Effective capacity is capped at 12 spaces per lane. {v.moved}{" "}
            vehicles can switch to side lanes.
          </small>
          <button
            className="btn"
            disabled={!areas.length}
            onClick={() =>
              s.patch({
                scenario: {
                  ...c,
                  lanes: Math.min(36, areas.length),
                  capacity: Math.max(20, Math.min(432, m.free)),
                  coverage: Math.round((100 * m.sensors) / areas.length),
                },
              })
            }
          >
            Use map snapshot · {m.free} free
          </button>
          <button className="btn" onClick={() => s.patch({ scenario })}>
            Reset scenario
          </button>
        </div>
      </div>
      <section className="blockPanel stack mt-4">
        <h3>
          Illustrative simulation — actual impact requires pilot validation.
        </h3>
        <p>
          Both views account for the same {c.demand} vehicles. The model starts
          at 32% side-lane use. Adoption and sensor coverage determine the share
          redirected, within spare capacity. Each 10% redirected cuts two
          minutes from a 12-minute search, down to two minutes.
        </p>
        <p>
          For a pilot, compare kerb counts, timed searches and occupied bays on
          matched weekdays before and after rollout. Audit false availability,
          resident complaints and emergency access separately.
        </p>
      </section>
    </Page>
  );
}
