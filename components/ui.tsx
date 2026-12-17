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
  const t = useT();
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
          <button
            className="icon"
            aria-label={t("Close", "बंद करें", "बंद करा")}
            onClick={close}
          >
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
function areaLabel(area: Destination["area"], lang: Lang) {
  if (lang === "en") return area;
  return area === "Sitabuldi"
    ? "सीताबर्डी"
    : destinations[areas.indexOf(area)][lang];
}

const searchKey = (text: string) =>
  text
    .normalize("NFD")
    .replace(/़/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

export function SearchBox({ simple = false }: { simple?: boolean }) {
  const { lang, dest, patch } = useGrid(),
    [open, set] = useState(false),
    [q, search] = useState(""),
    [index, highlight] = useState(0),
    router = useRouter(),
    input = useRef<HTMLInputElement>(null),
    t = useT();
  const query = searchKey(q);
  const list = destinations.filter((d) =>
    [d.name, d.area, d.hi, d.mr, areaLabel(d.area, lang)].some((name) =>
      searchKey(name).includes(query),
    ),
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
        aria-label={t("Destination search", "गंतव्य खोजें", "गंतव्य शोधा")}
        placeholder={t(
          "Search destination or landmark",
          "गंतव्य या प्रमुख स्थान खोजें",
          "गंतव्य किंवा जवळची खूण शोधा",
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
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") input.current?.blur();
          if (e.key === "ArrowDown")
            highlight(Math.max(0, Math.min(list.length - 1, index + 1)));
          if (e.key === "ArrowUp") highlight(Math.max(0, index - 1));
          if (e.key === "Enter" && list[index]) choose(list[index]);
        }}
      />
      {open ? (
        <button
          aria-label={t("Close search", "खोज बंद करें", "शोध बंद करा")}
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
                <small>{areaLabel(d.area, lang)}</small>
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
          {areaLabel(area, s.lang)}
        </button>
      ))}
    </div>
  );
}
export const price = (l: ParkingLane) => (l.fee ? "₹" + l.fee + "/hr" : "Free");
export function Confidence({ lane: l }: { lane: ParkingLane }) {
  const t = useT();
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
        title={t(
          "How is confidence estimated?",
          "भरोसे का अनुमान कैसे लगाया जाता है?",
          "विश्वासार्हता कशी ठरवली जाते?",
        )}
      >
        <ShieldCheck size={15} />
        {i.confidence}%
      </button>
      {open && (
        <Modal
          close={() => set(false)}
          title={t(
            "Availability confidence",
            "उपलब्धता की विश्वसनीयता",
            "उपलब्धतेची विश्वासार्हता",
          )}
        >
          <p>
            {i.confidence}% · {l.name}
          </p>
          <div className="stack my-4">
            {Object.entries({
              [t("Baseline", "आधार अंक", "मूळ गुण")]: 64,
              [t("Sensor freshness", "सेंसर की जानकारी", "सेन्सरची माहिती")]:
                +i.sensor.toFixed(1),
              [t("Community reports", "समुदाय की रिपोर्ट", "समुदायाचे अहवाल")]:
                i.community,
              [t("Recent check-in", "हाल का चेक-इन", "अलीकडील चेक-इन")]:
                i.checkins,
              [t(
                "Age penalty",
                "पुरानी जानकारी की कटौती",
                "जुन्या माहितीची वजावट",
              )]: -Number((i.age * 1.8).toFixed(1)),
              [t("Conflicting reports", "विरोधी रिपोर्ट", "विसंगत अहवाल")]:
                i.conflict ? -18 : 0,
            }).map(([k, v]) => (
              <div key={k} className="row">
                <small>{k}</small>
                {v}
              </div>
            ))}
          </div>
          <p>
            {t(
              "Rounded and capped at 99%. Confidence estimates the quality of simulated data. It never guarantees a space.",
              "अधिकतम अंक 99% हैं। यह डेमो के आँकड़ों की विश्वसनीयता का अनुमान है। खाली जगह की गारंटी नहीं है।",
              "कमाल गुण 99% आहेत. हा डेमोमधील माहितीच्या विश्वासार्हतेचा अंदाज आहे. जागा मिळण्याची हमी नाही.",
            )}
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
          {i.d} {t("m", "मी.", "मी.")} · {mins(i.d)} {t("min", "मिनट", "मि.")}
        </span>
        <em />
        <span>
          {!l.fee
            ? t("Free", "मुफ़्त", "मोफत")
            : "₹" + l.fee + t("/hr", "/घंटा", "/तास")}
        </span>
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
            ·{" "}
            {l.vehicles
              .map((v) =>
                v === "Two-wheeler"
                  ? t(v, "दो पहिया", "दुचाकी")
                  : v === "Car"
                    ? t(v, "कार", "कार")
                    : v,
              )
              .join(", ")}
          </div>
          <div>
            <Radio />
            {i.source === "Sensor"
              ? t("Sensor", "सेंसर", "सेन्सर")
              : i.source === "Community"
                ? t("Community", "समुदाय", "समुदाय")
                : t("Estimate", "अनुमान", "अंदाज")}{" "}
            ·{" "}
            {s.lang === "en"
              ? age(i.last, s.now)
              : new Date(i.last).toLocaleTimeString(s.lang + "-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                })}{" "}
            ·{" "}
            {l.listing
              ? t("Private", "निजी", "खाजगी")
              : t("Public", "सार्वजनिक", "सार्वजनिक")}
          </div>
          <p>
            {i.d <= 250
              ? t("Short walk", "कम पैदल दूरी", "कमी चालावे लागेल")
              : i.free / l.capacity > 0.4
                ? t("Good availability", "पर्याप्त जगह", "भरपूर जागा")
                : t("Nearby option", "पास का विकल्प", "जवळचा पर्याय")}
            {l.fee
              ? t(
                  " at ₹" + l.fee + " per hour",
                  " · ₹" + l.fee + "/घंटा",
                  " · ₹" + l.fee + "/तास",
                )
              : t(" with no parking fee", " · मुफ़्त पार्किंग", " · मोफत पार्किंग")}
            {i.confidence >= 85
              ? t(" and fresh data", " · ताज़ा जानकारी", " · अद्ययावत माहिती")
              : ""}
            .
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
            aria-label={t(
              "Parking info",
              "पार्किंग की जानकारी",
              "पार्किंगची माहिती",
            )}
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
