"use client";
import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Activity,
  Map,
  Table2,
  ShieldCheck,
  Radio,
  ChartSpline,
} from "lucide-react";
import { useGrid, metrics, info, active } from "@/lib/store";
import { type ParkingLane, areas, age, destinations, hours } from "@/lib/data";
import { Page, Modal, Stat } from "./ui";
import { CityMap } from "./Home";
import { Reports } from "./Parking";
const Graph = dynamic(() => import("./Graph"), { ssr: false });
function Manage({ lane: l, close }: { lane: ParkingLane; close: () => void }) {
  const s = useGrid(),
    [value, set] = useState(l),
    [note, msg] = useState("");
  return (
    <Modal title={l.name} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          s.update(l.id, {
            capacity: value.capacity,
            status: value.status,
            open: value.open,
            close: value.close,
          });
          close();
        }}
      >
        <div className="row">
          <span className="tag">
            <Radio />
            {l.sensor ? "Online" : "Offline"}
          </span>
          <small>Updated {age(info(s, l).last, s.now)}</small>
        </div>
        <div className="two">
          <label className="field">
            Capacity
            <input
              type="number"
              min={Math.max(
                1,
                ...s.gates
                  .filter((g) => g.lane === l.id)
                  .map(
                    (g) =>
                      Math.max(
                        g.slot,
                        g.incident?.target ?? 0,
                        g.incident?.bay ?? 0,
                      ) + 1,
                  ),
                active(s)?.lane === l.id ? (active(s)?.bay ?? 0) + 1 : 1,
              )}
              max={250}
              value={value.capacity || ""}
              required
              onChange={(e) => set({ ...value, capacity: +e.target.value })}
            />
          </label>
          <label className="field">
            Status
            <select
              value={value.status}
              onChange={(e) =>
                set({
                  ...value,
                  status: e.target.value as ParkingLane["status"],
                })
              }
            >
              {[
                "Open",
                "Restricted",
                "Closed",
                "Emergency access",
                "No data",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Open hour
            <input
              type="number"
              min={0}
              max={23}
              required
              value={value.open}
              onChange={(e) => set({ ...value, open: +e.target.value })}
            />
          </label>
          <label className="field">
            Close hour
            <input
              type="number"
              min={value.open + 1}
              max={24}
              required
              value={value.close}
              onChange={(e) => set({ ...value, close: +e.target.value })}
            />
          </label>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => {
            s.update(l.id, {});
            s.patch({ reports: s.reports.filter((r) => r.lane !== l.id) });
            msg("Verified simulated count · reports reconciled");
          }}
        >
          <ShieldCheck size={18} />
          Simulate verification
        </button>
        {note && <small>{note}</small>}
        <Reports lane={l} manage />
        <button className="btn primary">Save lane</button>
      </form>
    </Modal>
  );
}
export default function Dashboard() {
  const s = useGrid(),
    [area, set] = useState("All areas"),
    [period, choose] = useState("Today"),
    [edit, manage] = useState("");
  const lanes = s.lanes.filter((l) => area === "All areas" || l.area === area),
    m = metrics(s, lanes),
    l = s.lanes.find((l) => l.id === edit);
  const factor = period === "Today" ? 1 : period === "Peak hours" ? 1.35 : 0.9;
  const main = Math.round((m.occupied * 0.32 + m.unavailable * 0.46) * factor),
    time = Math.round(
      (2 + m.util / 15 + (m.unavailable / (m.capacity || 1)) * 4) * factor,
    );
  const modeled = (value: number) =>
    Math.min(m.capacity, Math.round(value * factor * m.occupied));
  const demand = [
    0.44, 0.76, 0.92, 0.86, 0.88, 1, 0.92, 1.13, 1.3, 0.98, 0.65,
  ].map((v, i) => ({
    name: (6 + i * 1.5).toString().replace(".5", ":30") + "h",
    value: modeled(v),
  }));
  const filtered = areas.filter((a) => area === "All areas" || a === area);
  const util = filtered.map((name) => ({
    name,
    value: Math.min(
      100,
      Math.round(
        factor *
          metrics(
            s,
            lanes.filter((l) => l.area === name),
          ).util,
      ),
    ),
  }));
  const reports = s.reports.filter((r) => lanes.some((l) => r.lane === l.id));
  const stats: [string, number, string?][] = [
    ["Monitored lanes", lanes.length],
    ["Total capacity", m.capacity],
    ["Occupied", m.occupied],
    ["Available", m.free],
    ["Utilisation", m.util, "%"],
    ["Unavailable bays", m.unavailable],
    ["Main-road est.", main],
    ["Avg. search", time, " min"],
    ["Active passes", Number(lanes.some((l) => l.id === active(s)?.lane))],
    ["Recent reports", reports.length],
    ["Sensors online", m.sensors],
    ["Private hosts", lanes.filter((l) => l.listing).length],
    ["Restricted", lanes.filter((l) => info(s, l).status !== "Open").length],
    ["High demand", lanes.filter((l) => l.demand >= 70).length],
    [
      "Confirmed sessions",
      lanes.reduce((a, l) => a + l.confirmed + Number(info(s, l).session), 0),
    ],
  ];
  return (
    <Page
      label="Nagpur • Operator view"
      title="Municipal Dashboard — Simulation"
      action={
        <div className="flex gap-2 flex-wrap">
          <Link href="/gates?role=Operator" className="btn">
            <ShieldCheck size={16} /> GateShield
          </Link>
          <select
            className="input"
            aria-label="Area"
            value={area}
            onChange={(e) => set(e.target.value)}
          >
            {["All areas", ...areas].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <select
            className="input"
            aria-label="Time range"
            value={period}
            onChange={(e) => choose(e.target.value)}
          >
            {["Today", "Last 7 days", "Peak hours"].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
      }
    >
      <div className="dashLayout">
        <aside className="blockPanel">
          {[Activity, Map, ChartSpline, Table2].map((Icon, n) => (
            <a
              key={n}
              title={["Snapshot", "Map", "Charts", "Manage lanes"][n]}
              href={"#d" + n}
            >
              <Icon size={20} />
            </a>
          ))}
        </aside>
        <div className="stack min-w-0">
          <div id="d0" className="stats many">
            {stats.map(([label, n, suffix]) => (
              <Stat key={label} label={label} n={n} suffix={suffix} />
            ))}
          </div>
          <div className="two" id="d1">
            <div className="relative">
              <CityMap
                key={area}
                mini
                preview
                destination={
                  destinations.find((d) => d.area === area) || s.dest
                }
              />
              <span className="tag absolute top-3 left-3">
                {area === "All areas" ? s.dest.area : area} · Map detail
              </span>
            </div>
            <div className="blockPanel stack">
              <h3>High-demand locations</h3>
              {lanes
                .slice()
                .sort((a, b) => b.demand - a.demand)
                .slice(0, 5)
                .map((l) => (
                  <button
                    key={l.id}
                    className="row text-left"
                    onClick={() => manage(l.id)}
                  >
                    <span>
                      {l.name}
                      <small className="block">{l.area}</small>
                    </span>
                    <span className="tag">{l.demand}% demand</span>
                  </button>
                ))}
            </div>
          </div>
          <p id="d2">
            Current inventory above. Demand, search time and main-road parking
            are modelled for {period.toLowerCase()} using simulated occupancy
            and time profiles.
          </p>
          <div className="two">
            <Graph title="Hourly parking demand" data={demand} />
            <Graph
              title="Main road vs side lanes"
              data={demand.map((d) => ({
                ...d,
                other: Math.round((main * d.value) / (m.occupied || 1)),
              }))}
              unit="Side lanes"
              compare="Main road"
              type="bar"
            />
            <Graph
              title="Area utilisation"
              data={util}
              type="bar"
              unit="Occupied %"
            />
            <Graph
              title="Average search time"
              data={demand.map((d) => ({
                ...d,
                value: Math.round((time * d.value) / (m.occupied || 1)),
              }))}
              unit="Minutes"
            />
            <Graph
              title="Vehicle mix estimate"
              type="bar"
              data={["Two-wheelers", "Cars", "EVs"].map((name, j) => ({
                name,
                value: [
                  Math.round(m.occupied * 0.52),
                  Math.round(m.occupied * 0.4),
                  m.occupied -
                    Math.round(m.occupied * 0.52) -
                    Math.round(m.occupied * 0.4),
                ][j],
              }))}
              unit="Vehicles"
            />
            <Graph
              title="Weekly demand"
              data={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                (name, j) => ({
                  name,
                  value: modeled([0.82, 0.93, 0.96, 0.88, 1, 1.2, 1.15][j]),
                }),
              )}
            />
            <Graph
              title="Sensor health"
              type="bar"
              data={filtered.map((name) => {
                const subset = lanes.filter((l) => l.area === name),
                  value = metrics(s, subset).sensors;
                return { name, value, other: subset.length - value };
              })}
              unit="Online"
              compare="Offline"
            />
            <div className="blockPanel overflow-auto max-h-72">
              <h3>Community reports</h3>
              {reports.length ? (
                reports.map((r, j) => (
                  <button
                    key={j}
                    className="row w-full text-left mt-4"
                    onClick={() => manage(r.lane)}
                  >
                    {lanes.find((l) => l.id === r.lane)?.name}
                    <small>
                      {r.type} · {age(r.at, s.now)}
                    </small>
                  </button>
                ))
              ) : (
                <p>No reports in the last 10 minutes.</p>
              )}
            </div>
          </div>
          <section className="blockPanel min-w-0" id="d3">
            <h2>Lane management</h2>
            <div className="overflow-auto max-w-full">
              <table>
                <thead>
                  <tr>
                    {[
                      "Lane",
                      "Area",
                      "Spots",
                      "Hours",
                      "Sensor",
                      "Status",
                      "",
                    ].map((v) => (
                      <th key={v}>{v}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lanes.map((l) => {
                    const i = info(s, l);
                    return (
                      <tr key={l.id}>
                        <td>{l.name}</td>
                        <td>{l.area}</td>
                        <td>
                          {i.free} / {l.capacity}
                        </td>
                        <td>{hours(l)}</td>
                        <td>{l.sensor ? "Online" : "Offline"}</td>
                        <td style={{ color: i.color }}>{i.status}</td>
                        <td>
                          <button
                            className="btn small"
                            onClick={() => manage(l.id)}
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
      {l && <Manage lane={l} close={() => manage("")} />}
    </Page>
  );
}
