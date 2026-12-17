"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Motorbike,
  CarFront,
  CarTaxiFront,
  MapPin,
  Search,
  X,
  Navigation,
  Footprints,
  ShieldCheck,
  ChevronRight,
  CheckCircle2,
  Radio,
  Car,
  Zap,
  ChevronDown,
} from "lucide-react";
import { animate } from "motion/react";
import { useGrid, info, type Lang, type Data } from "@/lib/store";
import {
  vehicles,
  areas,
  destinations,
  mins,
  age,
  type ParkingLane,
  type Destination,
} from "@/lib/data";
export const langs: Record<Lang, string> = {
  en: "English",
  hi: "हिन्दी",
  mr: "मराठी",
};
export function useT() {
  const lang = useGrid((s) => s.lang);
  return (en: string, hi: string, mr: string) =>
    lang === "en" ? en : lang === "hi" ? hi : mr;
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="p-5">
        <div className="row mb-5">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Count({ n }: { n: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.textContent = String(n);
      return;
    }
    const a = animate(Number(node.textContent) || 0, n, {
      duration: 0.5,
      onUpdate: (v) => (node.textContent = String(Math.round(v))),
    });
    return () => a.stop();
  }, [n]);
  return <span ref={ref} />;
}
export const localName = (d: Destination, lang: Lang) =>
  lang === "en" ? d.name : d[lang];
export function SearchBox({ simple = false }: { simple?: boolean }) {
  const { lang, dest, patch } = useGrid(),
    [open, set] = useState(false),
    [q, search] = useState(""),
    [index, highlight] = useState(0),
    router = useRouter(),
    input = useRef<HTMLInputElement>(null),
    t = useT();
  const list = destinations.filter((d) =>
    [d.name, d.area, d.hi, d.mr]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  function choose(d: Destination) {
    patch({ dest: d, selected: "" });
    set(false);
    input.current?.blur();
    if (!simple) router.push("/");
  }
  useEffect(() => {
    if (simple) return;
    function shortcut(e: KeyboardEvent) {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [simple]);
  return (
    <div
      className={"searchBox " + (simple ? "simple" : "")}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
    >
      <Search size={19} />
      <input
        ref={input}
        aria-label="Destination search"
        placeholder={t(
          "Search destination or landmark",
          "स्थान या जगह खोजें",
          "ठिकाण शोधा",
        )}
        value={
          open
            ? q
            : simple || destinations[0].name !== dest.name
              ? localName(dest, lang)
              : ""
        }
        onChange={(e) => {
          search(e.target.value);
          highlight(0);
        }}
        onFocus={() => {
          set(true);
          search("");
          highlight(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") input.current?.blur();
          if (e.key === "ArrowDown")
            highlight(Math.max(0, Math.min(list.length - 1, index + 1)));
          if (e.key === "ArrowUp") highlight(Math.max(0, index - 1));
          if (e.key === "Enter" && list[index]) choose(list[index]);
        }}
      />
      {open ? (
        <button
          aria-label="Close search"
          onClick={() => {
            set(false);
            input.current?.blur();
          }}
        >
          <X size={17} />
        </button>
      ) : (
        !simple && <kbd>/</kbd>
      )}
      {open && (
        <div className="searchList panel">
          {list.length === 0 ? (
            <p className="p-4">
              {t(
                "No demo destination found",
                "यह स्थान नहीं मिला",
                "हे ठिकाण सापडले नाही",
              )}
            </p>
          ) : (
            list.map((d, i) => (
              <button
                key={d.name}
                className={index === i ? "lit" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(d)}
              >
                <MapPin size={16} />
                {localName(d, lang)}
                <small>{d.area}</small>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
export function Vehicles({ compact = false }: { compact?: boolean }) {
  const s = useGrid(),
    t = useT();
  return (
    <div className={"vehicles " + (compact ? "compact" : "")}>
      {vehicles.map((v, i) => {
        const Icon = [Motorbike, CarFront, CarTaxiFront][i];
        return (
          <button
            key={v}
            aria-pressed={v === s.vehicle}
            onClick={() => s.patch({ vehicle: v, selected: "" })}
          >
            {i === 2 ? (
              <span className="ev">
                <Car size={22} />
                <Zap size={11} fill="currentColor" />
              </span>
            ) : (
              <Icon size={23} strokeWidth={1.8} />
            )}
            {
              [
                t("Two-wheeler", "दो पहिया", "दुचाकी"),
                t("Car", "कार", "कार"),
                t("EV", "ईवी", "ईव्ही"),
              ][i]
            }
          </button>
        );
      })}
    </div>
  );
}
export function Areas() {
  const s = useGrid();
  return (
    <div className="areas panel">
      {areas.map((area, i) => (
        <button
          key={area}
          aria-pressed={area === s.dest.area}
          onClick={() => s.patch({ dest: destinations[i], selected: "" })}
        >
          {s.dest.area === area && <MapPin size={15} strokeWidth={2.5} />}
          {localName(
            {
              ...destinations[i],
              name: area,
              hi: i ? destinations[i].hi : "सीताबर्डी",
              mr: i ? destinations[i].mr : "सीताबर्डी",
            },
            s.lang,
          )}
        </button>
      ))}
    </div>
  );
}
export const price = (l: ParkingLane) => (l.fee ? "₹" + l.fee + "/hr" : "Free");
export function Confidence({ lane: l }: { lane: ParkingLane }) {
  const s = useGrid(),
    i = info(s, l),
    [open, set] = useState(false);
  return (
    <>
      <button
        className="confidence"
        onClick={(e) => {
          e.stopPropagation();
          set(true);
        }}
        title="How is confidence estimated?"
      >
        <ShieldCheck size={15} />
        {i.confidence}%
      </button>
      {open && (
        <Modal close={() => set(false)} title="Availability confidence">
          <p>
            {i.confidence}% · {l.name}
          </p>
          <div className="stack my-4">
            {Object.entries({
              Baseline: 64,
              "Sensor freshness": +i.sensor.toFixed(1),
              "Community reports": i.community,
              "Recent check-in": i.checkins,
              "Age penalty": -Number((i.age * 1.8).toFixed(1)),
              "Conflicting reports": i.conflict ? -18 : 0,
            }).map(([k, v]) => (
              <div key={k} className="row">
                <small>{k}</small>
                {v}
              </div>
            ))}
          </div>
          <p>
            Rounded and capped at 99%. Confidence estimates the quality of
            simulated data. It never guarantees a space.
          </p>
        </Modal>
      )}
    </>
  );
}
export function navigate(s: Data, l: ParkingLane) {
  return {
    selected: l.id,
    dest: s.dest.area === l.area ? s.dest : destinations[areas.indexOf(l.area)],
  };
}
export function LaneCard({
  lane: l,
  expanded = false,
  onSelect,
}: {
  lane: ParkingLane;
  expanded?: boolean;
  onSelect?: () => void;
}) {
  const s = useGrid(),
    i = info(s, l),
    router = useRouter(),
    t = useT(),
    [more, set] = useState(false);
  function select() {
    s.patch(navigate(s, l));
    onSelect?.();
  }
  return (
    <article
      className={"laneCard " + (s.selected === l.id ? "selected" : "")}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest("button,a,dialog")) select();
      }}
    >
      <div className="row gap-2">
        <button className="laneName" onClick={select}>
          {l.name}
        </button>
        <span className="spots" style={{ color: i.color }}>
          {i.free}
          <small>/ {l.capacity}</small> {t("open", "खाली", "रिकाम्या")}
        </span>
      </div>
      <div className="facts">
        <span>
          <Footprints />
          {i.d} m · {mins(i.d)} {t("min", "मिनट", "मि.")}
        </span>
        <em />
        <span>{!l.fee ? t("Free", "मुफ़्त", "मोफत") : price(l)}</span>
        <em />
        <Confidence lane={l} />
      </div>
      {(more || expanded) && (
        <div className="cardExtra">
          <div>
            <CheckCircle2 />
            {i.reason === "Eligible"
              ? t("Eligible", "अनुमत", "पात्र")
              : i.reason}{" "}
            · {l.vehicles.join(", ")}
          </div>
          <div>
            <Radio />
            {i.source} · {age(i.last, s.now)} ·{" "}
            {l.listing ? "Private" : "Public"}
          </div>
          <p>
            {i.d <= 250
              ? "Short walk"
              : i.free / l.capacity > 0.4
                ? "Good availability"
                : "Nearby option"}
            {l.fee ? " at ₹" + l.fee + " per hour" : " with no parking fee"}
            {i.confidence >= 85 ? " and fresh data" : ""}.
          </p>
        </div>
      )}
      <div className="row cardActions">
        <button
          onClick={() => {
            select();
            router.push("/");
          }}
        >
          <Navigation size={14} />
          {t("Navigate", "रास्ता", "मार्ग")}
        </button>
        {!expanded && (
          <button
            className="infoToggle"
            aria-expanded={more}
            onClick={() => set(!more)}
            aria-label="Parking info"
          >
            <ChevronDown size={15} />
          </button>
        )}
        <Link href={"/lane/" + l.id}>
          {t("View details", "विवरण", "तपशील")}
          <ChevronRight size={15} />
        </Link>
      </div>
    </article>
  );
}
export function Page({
  label,
  title,
  action,
  children,
}: {
  label: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="page">
      <header className="row flex-wrap gap-4 mb-6">
        <div>
          <small className="eyebrow">{label}</small>
          <h1>{title}</h1>
        </div>
        {action}
      </header>
      {children}
    </main>
  );
}
export function Stat({
  label,
  n,
  suffix,
  icon,
}: {
  label: string;
  n: number;
  suffix?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="stat">
      <small>
        {icon}
        {label}
      </small>
      <b>
        <Count n={n} />
        {suffix}
      </b>
    </div>
  );
}
