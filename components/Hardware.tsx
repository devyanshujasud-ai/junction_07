"use client";
import { Wifi, WifiOff, Cpu, RotateCcw } from "lucide-react";
import { useGrid, info, type Action } from "@/lib/store";
import { age, clock } from "@/lib/data";
import { Page, Stat, Confidence } from "./ui";
import { LaneScene } from "./Scene";
export default function Hardware() {
  const s = useGrid(),
    l = s.lanes.find((l) => l.id === s.hardware) || s.lanes[0],
    i = info(s, l);
  const events = s.events.filter((e) => e.lane === l.id),
    last = events[0];
  function send(a: Action) {
    s.sensorAction(l.id, a);
  }
  return (
    <Page
      title="Lane simulator"
      label="Optional IoT • Simulated ESP32"
      action={
        <select
          className="input"
          aria-label="Select parking lane"
          value={l.id}
          onChange={(e) => s.patch({ hardware: e.target.value })}
        >
          {s.lanes.map((q) => (
            <option key={q.id} value={q.id}>
              {q.area} · {q.name}
            </option>
          ))}
        </select>
      }
    >
      <div className="split">
        <div className="stack content-start">
          <section className="blockPanel stack">
            <div className="row">
              <h3>{l.name}</h3>
              <span className="tag">
                {l.controlled ? "Controlled entry" : "Open street"}
              </span>
            </div>
            <LaneScene
              online={l.sensor}
              util={(100 * i.count) / l.capacity}
              event={last ? last.type + last.at : ""}
            />
            <div className="stats sensorStats">
              {[
                ["Entry count", l.entries],
                ["Exit count", l.exits],
                ["Est. occupied", i.count],
                ["Confirmed", l.confirmed + Number(i.session)],
              ].map(([label, value]) => (
                <Stat key={label} label={String(label)} n={+value} />
              ))}
            </div>
            <div className="row">
              <small>
                Last signal · {l.signal ? age(l.signal, s.now) : "None"} ·{" "}
                {i.source}
              </small>
              <Confidence lane={l} />
            </div>
          </section>
          <section className="blockPanel">
            <h3>Event log</h3>
            {events.length ? (
              events.slice(0, 8).map((e, n) => (
                <div className="row mt-3" key={n}>
                  {e.type}
                  <small>{clock(e.at)}</small>
                </div>
              ))
            ) : (
              <p className="mt-3">Ready for simulated movement.</p>
            )}
          </section>
        </div>
        <div className="stack content-start">
          <div className="beacon" style={{ color: i.color }}>
            <small>JUNCTION LED · PARKING</small>
            <b>LANE {l.id.length > 4 ? "P" : l.id} →</b>
            <strong>
              {i.status === "Open"
                ? String(i.free).padStart(2, "0") + " SPACES"
                : i.status.toUpperCase()}
            </strong>
            <small>
              {i.d} M · {l.sensor ? "SENSOR" : i.source.toUpperCase()}
            </small>
          </div>
          <section className="blockPanel stack">
            <div className="row">
              <h3>
                <Cpu />
                ESP32
              </h3>
              <button
                className="btn small"
                style={{ color: l.sensor ? "#4ade80" : "#f59e0b" }}
                onClick={() => send("Toggle sensor")}
              >
                {l.sensor ? <Wifi /> : <WifiOff />}Sensor{" "}
                {l.sensor ? "online" : "offline"}
              </button>
            </div>
            <div className="segments">
              {["Open street", "Controlled entry"].map((v, n) => (
                <button
                  key={v}
                  aria-pressed={l.controlled === !!n}
                  onClick={() => {
                    if (l.controlled !== !!n) send("Switch mode");
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
            <p>
              {l.controlled
                ? "Entry estimates occupancy. Confirming a pending vehicle counts it once."
                : "Movement alone never changes occupancy. Confirm a parking event to reconcile the estimate."}
            </p>
            <div className="two gap-2">
              {(
                [
                  "Vehicle entered",
                  "Vehicle exited",
                  "Passed through",
                  "Confirm parked",
                  "Confirm departure",
                  "Peak hour",
                ] as Action[]
              ).map((a, n) => (
                <button
                  key={a}
                  className="btn small"
                  disabled={
                    n <= 2
                      ? !l.sensor
                      : n === 3
                        ? !i.free && !l.pending
                        : n === 4
                          ? !l.occupied
                          : i.free <= 1
                  }
                  onClick={() => send(a)}
                >
                  {a}
                </button>
              ))}
            </div>
            <button className="btn" onClick={() => send("Reset simulation")}>
              <RotateCcw size={16} />
              Reset simulation
            </button>
          </section>
        </div>
      </div>
    </Page>
  );
}
