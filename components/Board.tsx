"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import {
  Usb,
  Download,
  Unplug,
  Radio,
  CircleParking,
  ChevronRight,
  Cpu,
} from "lucide-react";
import {
  listen,
  parseFrame,
  serialAPI,
  type Slot,
  type Reading,
} from "@/lib/esp32";
import "./board.css";
const World = dynamic(() => import("./ParkingWorld"), { ssr: false });
const unknown: Slot[] = ["Unknown", "Unknown", "Unknown"];
const samples = [
  "GG1,8,25,0,1",
  "GG1,8,10,0,1",
  "GG1,22,10,1,1",
  "GG1,22,22,1,1",
];
const sketch = "/firmware/GalliGrid/GalliGrid.ino";
type Phase =
  "Offline" | "Connecting" | "Waiting" | "Live" | "Signal lost" | "Preview";
export default function Board() {
  const [phase, setPhase] = useState<Phase>("Offline");
  const [data, setData] = useState<Reading | null>(null);
  const [message, setMessage] = useState("");
  const [last, setLast] = useState("");
  const supported = typeof navigator !== "undefined" && !!serialAPI();
  const connection = useRef<AbortController | null>(null);
  const watching = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const preview = phase === "Preview";
  const active = phase !== "Offline" && !preview;
  const slots = data?.slots ?? unknown;
  const count = (state: Slot) => slots.filter((x) => x === state).length;
  function clear() {
    setData(null);
    setLast("");
    setMessage("");
    setPhase("Offline");
  }
  function stop() {
    connection.current?.abort();
    connection.current = null;
    clearTimeout(watching.current);
    clear();
  }
  useEffect(() => {
    return () => {
      connection.current?.abort();
      clearTimeout(watching.current);
    };
  }, []);
  useEffect(() => {
    if (!preview) return;
    let index = 0;
    const timer = setInterval(
      () => setData(parseFrame(samples[++index % samples.length])),
      4000,
    );
    return () => clearInterval(timer);
  }, [preview]);
  async function connect() {
    const api = serialAPI();
    if (!api || connection.current) return;
    const controller = new AbortController();
    connection.current = controller;
    const signal = controller.signal;
    clear();
    setPhase("Connecting");
    function timeout(ms: number) {
      clearTimeout(watching.current);
      watching.current = setTimeout(() => {
        setData(null);
        setPhase("Signal lost");
        setMessage(
          "No valid readings. Check the USB cable, selected port and GalliGrid sketch. Listening for new data.",
        );
      }, ms);
    }
    try {
      const port = await api.requestPort();
      await listen(
        port,
        signal,
        () => {
          setPhase("Waiting");
          timeout(8000);
        },
        (reading) => {
          if (signal.aborted) return;
          setPhase("Live");
          setData(reading);
          setMessage("");
          timeout(3000);
          setLast(new Date().toLocaleTimeString("en-IN", { hour12: false }));
        },
      );
      if (!signal.aborted)
        setMessage("USB disconnected. Reconnect the board to resume.");
    } catch (error) {
      if (!signal.aborted)
        setMessage(
          error instanceof DOMException && error.name === "NotFoundError"
            ? "No port selected."
            : "Could not read the ESP32. Close Serial Monitor and any other connected tabs, then reconnect.",
        );
    } finally {
      if (!signal.aborted) {
        connection.current = null;
        clearTimeout(watching.current);
        setPhase("Offline");
        setData(null);
        setLast("");
      }
    }
  }
  return (
    <main className="boardPage">
      <div className="boardHeading">
        <div>
          <p>
            <Cpu size={17} /> ESP32 · THREE-BAY SYSTEM
          </p>
          <h1>Parking monitor</h1>
        </div>
        <button
          className="connectBoard"
          disabled={!supported || phase === "Connecting"}
          onClick={active ? stop : connect}
        >
          {active ? <Unplug size={19} /> : <Usb size={20} />}
          {phase === "Connecting"
            ? "Choose port…"
            : active
              ? "Disconnect"
              : "Connect ESP32"}
        </button>
      </div>
      <div className="boardGrid">
        <section className="lot" aria-label="Three-dimensional parking display">
          <World slots={slots} />
          <div className="bill" aria-live="polite">
            <div className="billHead">
              <b>
                <CircleParking /> GalliGrid
              </b>
              <span>
                {preview
                  ? "SAMPLE DATA"
                  : phase === "Live"
                    ? "● LIVE USB"
                    : phase.toUpperCase()}
              </span>
            </div>
            <div className="billTotal">
              {data
                ? count("Vacant") +
                  " VACANT · " +
                  count("Parked") +
                  " PARKED" +
                  (count("Unknown")
                    ? " · " + count("Unknown") + " UNKNOWN"
                    : "")
                : "AWAITING SENSOR DATA"}
            </div>
            <div className="billSlots">
              {slots.map((value, i) => (
                <div key={i} data-bay={value}>
                  SLOT 0{i + 1}
                  <strong>
                    {value === "Unknown" && data ? "No echo" : value}
                  </strong>
                  <span aria-hidden="true">{data?.raw[i] ?? "—"}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bayNumbers" aria-hidden>
            {slots.map((_, i) => (
              <b key={i}>0{i + 1}</b>
            ))}
          </div>
        </section>
        <aside className="boardSide">
          <section className="sensorPanel">
            <div className="feedTitle">
              <h2>Sensor readings</h2>
              <span data-live={phase === "Live"}>
                <Radio size={15} /> {phase}
              </span>
            </div>
            {slots.map((value, i) => (
              <div key={i} className="feedRow">
                <div>
                  <b>Slot {i + 1}</b>
                  <small>
                    {
                      [
                        "Ultrasonic · GPIO 5 / 18",
                        "Ultrasonic · GPIO 19 / 23",
                        "Infrared · GPIO 27",
                      ][i]
                    }
                  </small>
                </div>
                <div>
                  <strong data-bay={value}>{value}</strong>
                  <small>{data?.raw[i] ?? "—"}</small>
                </div>
              </div>
            ))}
            <div className="feedFoot">
              <span>
                OLED at startup{" "}
                <b>{data ? (data.oled ? "Ready" : "Not found") : "—"}</b>
              </span>
              <span>
                Last frame <b>{last || "—"}</b>
              </span>
            </div>
          </section>
          <div className="boardHelp">
            <p role="status">
              {message ||
                (!supported && !preview
                  ? "USB needs desktop Chrome or Edge on HTTPS."
                  : preview
                    ? "Preview uses sample data. No board is connected."
                    : phase === "Live"
                      ? "Live in this tab only. Below 15 cm or IR LOW means parked. No echo means unknown."
                      : phase === "Waiting"
                        ? "Port open. Waiting for the first GalliGrid frame…"
                        : "Upload the sketch once, close Serial Monitor and select your ESP32 USB port.")}
            </p>
            {!active && (
              <button
                onClick={() => {
                  if (preview) stop();
                  else {
                    clear();
                    setPhase("Preview");
                    setData(parseFrame(samples[0]));
                  }
                }}
              >
                {preview ? "Stop preview" : "Preview animation"}{" "}
                <ChevronRight size={16} />
              </button>
            )}
          </div>
        </aside>
      </div>
      <div className="boardSetup">
        <div>
          <h2>Connect your board</h2>
          <p>
            1. Open the sketch in Arduino IDE with Adafruit GFX and Adafruit
            SSD1306 installed. Upload to your ESP32.
          </p>
          <p>
            2. Close Serial Monitor. In desktop Chrome or Edge, choose{" "}
            <b>Connect ESP32</b> and allow the USB port at 115200 baud.
          </p>
          <p>
            3. Keep this page open. Check each bay against the OLED. The city
            map uses separate demo data.
          </p>
        </div>
        <a href={sketch} download="GalliGrid.ino">
          <Download size={18} /> Download sketch
        </a>
      </div>
      <Link className="boardLegacy" href="/simulator">
        Open the separate lane simulator →
      </Link>
    </main>
  );
}
