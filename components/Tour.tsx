"use client";
import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  X,
  ChevronRight,
} from "lucide-react";
import { create } from "zustand";
import { motion } from "motion/react";
import { useGrid, rank, info, type Data } from "@/lib/store";
const steps = [
  [
    "/",
    "The parking problem",
    "Traffic builds on Sitabuldi’s main roads while nearby spaces go unused.",
    ".station",
  ],
  [
    "/",
    "Find best parking",
    "For this car, the map ranks eligible lanes near Sitabuldi Metro Station.",
    ".findBtn",
  ],
  [
    "/lane/01",
    "Check eligibility",
    "Fresh sensor readings and community reports support a confidence estimate. Always check signs.",
    ".confidence",
  ],
  [
    "/",
    "Follow the blue route",
    "The highlighted walk connects the suggested parking entrance to the interchange.",
    ".routeCallout",
  ],
  [
    "/pass",
    "A digital parking pass",
    "Check-in records one parked car. Public parking is never reserved.",
    ".stub",
  ],
  [
    "/simulator",
    "Detect movement",
    "A vehicle enters. Open-street movement changes the entry count without claiming a bay.",
    ".sensorStats",
  ],
  [
    "/simulator",
    "Update the junction",
    "A confirmed parked vehicle uses one more space. Drivers see the new count on the LED beacon.",
    ".beacon",
  ],
  [
    "/dashboard",
    "Monitor the city",
    "The operator sees the updated inventory alongside reports, trends and sensor health.",
    ".many",
  ],
  [
    "/impact",
    "Measure the difference",
    "Compare the same demand before and after redirection. These are illustrative outcomes.",
    ".impact .scene",
  ],
];
const useTour = create<{ index: number; playing: boolean }>(() => ({
  index: -1,
  playing: false,
}));
let backup: Data | undefined;
let visited = -1;
export function startTour() {
  if (!backup) {
    backup = useGrid.getState();
    try {
      sessionStorage.setItem("gg-before", JSON.stringify(backup));
    } catch {}
  }
  visited = -1;
  useGrid.getState().reset();
  useTour.setState({ index: 0, playing: true });
}
function show(n: number) {
  if (visited === n) return;
  visited = n;
  const s = useGrid.getState();
  if (n === 0) s.patch({ traffic: true });
  if (n === 1) s.patch({ traffic: false, selected: rank(s)[0]?.id || "01" });
  if (n === 3) s.patch({ selected: "01" });
  if (n === 4) s.book("01");
  if (n === 5) s.sensorAction("01", "Vehicle entered");
  if (n === 6) s.sensorAction("01", "Confirm parked");
}
export default function Tour() {
  const { index: n, playing } = useTour(),
    router = useRouter(),
    path = usePathname();
  const s = useGrid(),
    step = steps[n];
  function exit() {
    useTour.setState({ index: -1, playing: false });
    visited = -1;
    if (backup) {
      s.patch(backup);
      useGrid.getState().tick(Date.now());
      backup = undefined;
    }
    try {
      sessionStorage.removeItem("gg-before");
    } catch {}
    router.push("/");
  }
  useEffect(() => {
    if (n < 0) {
      try {
        const saved = sessionStorage.getItem("gg-before");
        if (saved) {
          useGrid.getState().patch(JSON.parse(saved));
          sessionStorage.removeItem("gg-before");
        }
      } catch {}
      return;
    }
    show(n);
    if (path !== step[0]) {
      router.push(step[0]);
      return;
    }
    let target: Element | null;
    const id = setTimeout(() => {
      target = document.querySelector(step[3]);
      target?.classList.add("spotlight");
      if (
        target &&
        path !== "/" &&
        target.getBoundingClientRect().bottom > innerHeight - 190
      )
        target.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 550);
    return () => {
      clearTimeout(id);
      target?.classList.remove("spotlight");
    };
  }, [n, path, router, step]);
  useEffect(() => {
    if (!playing || !step || path !== step[0]) return;
    const id = setTimeout(
      () => useTour.setState(n === 8 ? { playing: false } : { index: n + 1 }),
      8000,
    );
    return () => clearTimeout(id);
  }, [playing, n, step, path]);
  if (!step) return null;
  return (
    <aside className="tour panel">
      <div className="row">
        <span className="eyebrow">Live demo · {n + 1} / 9</span>
        <button aria-label="Exit demo" onClick={exit}>
          <X size={19} />
        </button>
      </div>
      <motion.div key={n} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <h3>{step[1]}</h3>
        <p>
          {step[2]} {n === 6 && info(s, s.lanes[0]).free + " spaces remain."}
        </p>
      </motion.div>
      <div className="row mt-3">
        <button
          className="icon"
          title="Restart"
          aria-label="Restart"
          onClick={startTour}
        >
          <RotateCcw />
        </button>
        <button
          className="icon"
          aria-label={playing ? "Pause" : "Autoplay"}
          onClick={() => useTour.setState({ playing: !playing })}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button className="btn small" onClick={exit}>
          <SkipForward />
          Skip
        </button>
        <button
          className="btn small primary"
          onClick={() =>
            n === 8 ? exit() : useTour.setState({ index: n + 1 })
          }
        >
          {n === 8 ? "Finish" : "Next"}
          <ChevronRight />
        </button>
      </div>
    </aside>
  );
}
