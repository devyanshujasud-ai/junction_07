"use client";
import "./parking-panel.css";
import dynamic from "next/dynamic";
import { useState, useRef } from "react";
import {
  SlidersHorizontal,
  ArrowRight,
  Play,
  ArrowUpRight,
  ParkingSquare,
  Route,
  Clock3,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  MapPinned,
} from "lucide-react";
import { type Filters, defaults, mins } from "@/lib/data";
import { useGrid, info, metrics, rank } from "@/lib/store";
import { Areas, Vehicles, Modal, LaneCard, Count, useT } from "./ui";
import { startTour } from "./Tour";
export const CityMap = dynamic(() => import("./Map"), {
  ssr: false,
  loading: () => (
    <div className="city grid place-items-center">
      <MapPinned className="animate-pulse text-blue-800" />
    </div>
  ),
});
function FiltersDialog({ close }: { close: () => void }) {
  const s = useGrid(),
    [f, set] = useState(s.filters);
  const t = useT();
  function update(value: Partial<Filters>) {
    set({ ...f, ...value });
  }
  return (
    <Modal
      title={t("Parking filters", "पार्किंग फ़िल्टर", "पार्किंग फिल्टर")}
      close={close}
    >
      <div className="stack">
        {(["cost", "access"] as const).map((k) => (
          <div key={k} className="segments">
            {(k === "cost"
              ? ["All", "Free", "Paid"]
              : ["All", "Public", "Private"]
            ).map((v) => (
              <button
                key={v}
                aria-pressed={f[k] === v}
                onClick={() => update({ [k]: v })}
              >
                {
                  (
                    {
                      All: t("All", "सभी", "सर्व"),
                      Free: t("Free", "मुफ़्त", "मोफत"),
                      Paid: t("Paid", "सशुल्क", "सशुल्क"),
                      Public: t("Public", "सार्वजनिक", "सार्वजनिक"),
                      Private: t("Private", "निजी", "खाजगी"),
                    } as Record<string, string>
                  )[v]
                }
              </button>
            ))}
          </div>
        ))}
        <label className="field">
          {t("Maximum walk", "पैदल दूरी", "चालण्याचे अंतर")} · {f.max}{" "}
          {t("m", "मी.", "मी.")}
          <input
            type="range"
            min={100}
            max={1000}
            step={50}
            value={f.max}
            onChange={(e) => update({ max: +e.target.value })}
          />
        </label>
        {(["confidence", "available", "accessible"] as const).map((k, i) => (
          <label className="row" key={k}>
            {
              [
                t(
                  "High confidence (85%+)",
                  "अधिक भरोसा (85%+)",
                  "जास्त विश्वास (85%+)",
                ),
                t("Available now", "अभी उपलब्ध", "आता उपलब्ध"),
                t("Accessible parking", "सुगम पार्किंग", "सुलभ पार्किंग"),
              ][i]
            }
            <input
              type="checkbox"
              checked={f[k]}
              onChange={(e) => update({ [k]: e.target.checked })}
            />
          </label>
        ))}
        <div className="row mt-3">
          <button className="btn" onClick={() => set(defaults)}>
            {t("Reset", "रीसेट", "रीसेट")}
          </button>
          <button
            className="btn primary"
            onClick={() => {
              s.patch({ filters: f, selected: "" });
              close();
            }}
          >
            {t("Show", "दिखाएँ", "दाखवा")} {rank({ ...s, filters: f }).length}{" "}
            {t("eligible lanes", "योग्य गलियाँ", "योग्य गल्ल्या")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
export default function Home() {
  const s = useGrid(),
    t = useT(),
    [filters, setFilters] = useState(false),
    [sort, setSort] = useState("Best match"),
    [found, setFound] = useState(false),
    [sheet, setSheet] = useState(false),
    drag = useRef(0);
  const ranked = rank(s),
    best = ranked[0],
    area = s.lanes.filter((l) => l.area === s.dest.area),
    m = metrics(s, area),
    filtered = JSON.stringify(defaults) !== JSON.stringify(s.filters);
  const list = ranked
    .slice()
    .sort((a, b) =>
      sort === "Nearest"
        ? info(s, a).d - info(s, b).d
        : sort === "Most spaces"
          ? info(s, b).free - info(s, a).free
          : 0,
    )
    .slice(0, 3);
  function find() {
    setSort("Best match");
    setFound(true);
    setSheet(true);
    s.patch({ selected: best?.id || "" });
  }
  return (
    <main className="home">
      <CityMap />
      <div className="mapTop">
        <Areas />
      </div>
      <div className="discovery">
        <aside
          className={"panel explore parkingPanel " + (sheet ? "raised" : "")}
        >
          <button
            className="handle"
            aria-label={t(
              "Toggle parking list",
              "पार्किंग सूची खोलें या बंद करें",
              "पार्किंग यादी उघडा किंवा बंद करा",
            )}
            onClick={(e) => {
              if (!e.detail || Math.abs(e.clientY - drag.current) < 10)
                setSheet(!sheet);
            }}
            onPointerDown={(e) => {
              drag.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              if (Math.abs(e.clientY - drag.current) > 10) {
                setSheet(e.clientY < drag.current);
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
          >
            <i />
          </button>
          <div className="finderBox">
            <div className="row finderHeading">
              <h2>{t("Find parking", "पार्किंग खोजें", "पार्किंग शोधा")}</h2>
              <button
                className={"filterBtn " + (filtered ? "lit" : "")}
                onClick={() => setFilters(true)}
              >
                <SlidersHorizontal size={15} />
                {t("Filters", "फ़िल्टर", "फिल्टर")}
                {filtered && " •"}
              </button>
            </div>
            <p className="parkingHint">
              {t(
                "Park on a side street. Keep main roads clear.",
                "गली में पार्क करें। मुख्य सड़क खाली रखें।",
                "गल्लीत पार्क करा. मुख्य रस्ता मोकळा ठेवा.",
              )}
            </p>
            <Vehicles />
            <button className="btn primary w-full findBtn" onClick={find}>
              {t(
                "Find best parking",
                "सर्वश्रेष्ठ पार्किंग खोजें",
                "सर्वोत्तम पार्किंग शोधा",
              )}
              <ArrowRight size={20} aria-hidden />
            </button>
          </div>
          <div className="row listTitle">
            <button
              aria-label={t(
                "Toggle nearby parking",
                "पास की पार्किंग दिखाएँ या छिपाएँ",
                "जवळची पार्किंग दाखवा किंवा लपवा",
              )}
              onClick={() =>
                window.innerWidth <= 740 ? setSheet(!sheet) : setFound(!found)
              }
            >
              {found
                ? t("Top matches", "बेहतरीन विकल्प", "सर्वोत्तम पर्याय")
                : t("Nearby parking", "पास की पार्किंग", "जवळची पार्किंग")}
              {sheet ? <ChevronDown /> : <ChevronUp />}
            </button>
            <label>
              <select
                aria-label={t("Sort parking", "क्रम बदलें", "क्रम बदला")}
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setFound(false);
                  setSheet(true);
                }}
              >
                {["Best match", "Nearest", "Most spaces"].map((x, i) => (
                  <option key={x} value={x}>
                    {
                      [
                        t(x, "सर्वश्रेष्ठ", "सर्वोत्तम"),
                        t(x, "नज़दीकी", "जवळचे"),
                        t(x, "अधिक जगह", "जास्त जागा"),
                      ][i]
                    }
                  </option>
                ))}
              </select>
              <ChevronDown size={14} />
            </label>
          </div>
          <div className="cards">
            {!list.length ? (
              <div className="text-center py-4">
                <p>
                  {t(
                    "No eligible lanes nearby",
                    "कोई जगह नहीं मिली",
                    "जागा सापडली नाही",
                  )}
                </p>
                <button
                  className="btn mt-2"
                  onClick={() => s.patch({ filters: defaults })}
                >
                  <RotateCcw size={15} />
                  {t("Reset filters", "फ़िल्टर हटाएँ", "फिल्टर काढा")}
                </button>
              </div>
            ) : (
              list.map((l) => (
                <LaneCard
                  key={l.id}
                  lane={l}
                  expanded={found}
                  onSelect={() => setSheet(false)}
                />
              ))
            )}
          </div>
        </aside>
        <button className="panel demoBtn" onClick={startTour}>
          <span>
            <Play size={15} fill="currentColor" />
          </span>
          {t("Start Live Demo", "डेमो शुरू करें", "डेमो सुरू करा")}
          <ArrowUpRight size={18} />
        </button>
      </div>
      <div className="bottomMap">
        <div className="overview panel">
          <div>
            <ParkingSquare />
            <span>
              <b>
                <Count n={m.free} />
              </b>
              {t("Open spots", "खाली जगह", "रिकाम्या जागा")}
            </span>
          </div>
          <em />
          <div>
            <Route />
            <span>
              <b>
                <Count n={area.length} />
              </b>
              {t("Parking lanes", "गलियाँ", "गल्ल्या")}
            </span>
          </div>
          <em />
          <div>
            <Clock3 />
            <span>
              <b>
                {best
                  ? mins(info(s, best).d) + t(" min", " मिनट", " मि.")
                  : "—"}
              </b>
              {t("Best walk", "पैदल समय", "चालण्याचा वेळ")}
            </span>
          </div>
        </div>
        <div className="legend panel">
          {[
            t("Available", "उपलब्ध", "उपलब्ध"),
            t("Limited", "सीमित", "मर्यादित"),
            t("Full", "भरा", "पूर्ण"),
            t("Restricted", "प्रतिबंधित", "प्रतिबंधित"),
          ].map((name, i) => (
            <span key={name}>
              <i
                style={{
                  background: ["#007443", "#a85600", "#b91c32", "#465b70"][i],
                }}
              />
              {name}
            </span>
          ))}
        </div>
      </div>
      {filters && <FiltersDialog close={() => setFilters(false)} />}
    </main>
  );
}
