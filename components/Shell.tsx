"use client";
import { useState, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Globe,
  ChevronDown,
  Menu,
  Map,
  UserRound,
  TicketCheck,
  PanelsTopLeft,
  House,
  Route,
  ChartNoAxesCombined,
  Store,
  Radio,
  ScanQrCode,
  RotateCcw,
  Info,
  Play,
  X,
} from "lucide-react";
import { useGrid, active, type Lang } from "@/lib/store";
import { SearchBox, langs, useT, Modal } from "./ui";
import Tour, { startTour } from "./Tour";

const links = [
  ["/", "Parking map", Map],
  ["/find", "Quick finder & QR", ScanQrCode],
  ["/pass", "Parking pass", TicketCheck],
  ["/share", "Galli-Share", Store],
  ["/owner", "Parking owner", House],
  ["/hardware", "Hardware simulator", Radio],
  ["/dashboard", "Municipal operator", PanelsTopLeft],
  ["/impact", "Impact simulator", ChartNoAxesCombined],
  ["/about", "About GalliGrid", Info],
] as const;
function Header() {
  const path = usePathname(),
    router = useRouter(),
    s = useGrid(),
    t = useT(),
    [menu, set] = useState(""),
    role = links.slice(4, 7).find((l) => l[0] === path);
  const toggle = (name: string) => set(menu === name ? "" : name);
  const RoleIcon = role?.[2] || UserRound;
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") set("");
    }
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, []);
  return (
    <>
      <header className={"topBar " + (path === "/" ? "homeBar" : "")}>
        <Link href="/" className="brand" onClick={() => set("")}>
          <span />
          <div>
            Galli<b>Grid</b>
            <small>
              {t(
                "Nagpur parking services",
                "नागपुर पार्किंग सेवाएँ",
                "नागपूर पार्किंग सेवा",
              )}
            </small>
          </div>
        </Link>
        {path === "/" ? (
          <SearchBox />
        ) : (
          <Link href="/" className="backMap">
            <Route size={16} />
            {t("Parking map", "पार्किंग नक्शा", "पार्किंग नकाशा")}
          </Link>
        )}
        <div className="navRight">
          <button className="demoChip" onClick={() => toggle("demo")}>
            <i />
            {t("Demo mode", "डेमो मोड", "डेमो मोड")}
          </button>
          {active(s) && (
            <Link className="activePass" href="/pass" aria-label="Active pass">
              <TicketCheck />
            </Link>
          )}
          <button
            aria-label="Language"
            className="lang"
            onClick={() => toggle("lang")}
          >
            <Globe size={17} />
            {s.lang.toUpperCase()}
            <ChevronDown size={14} />
          </button>
          <em />
          <button
            aria-label="Switch role"
            className="role"
            onClick={() => toggle("role")}
          >
            <span>
              <RoleIcon size={18} />
            </span>
            <b>{role?.[1] || t("Driver", "चालक", "चालक")}</b>
            <ChevronDown size={15} />
          </button>
          <button
            className="icon menuBtn"
            aria-label={t("Menu", "मेन्यू", "मेनू")}
            aria-expanded={menu === "nav"}
            onClick={() => toggle("nav")}
          >
            {menu === "nav" ? <X /> : <Menu />}
            <span>{t("Menu", "मेन्यू", "मेनू")}</span>
          </button>
        </div>
        {menu && menu !== "reset" && (
          <>
            <button
              className="backdrop"
              aria-label="Dismiss"
              onClick={() => set("")}
            />
            <div className={"flyout panel " + menu} onClick={() => set("")}>
              {menu === "lang" ? (
                Object.entries(langs).map(([k, v]) => (
                  <button
                    key={k}
                    className={s.lang === k ? "lit" : ""}
                    onClick={() => s.patch({ lang: k as Lang })}
                  >
                    {v}
                  </button>
                ))
              ) : (
                <>
                  {menu === "demo" && (
                    <p>
                      Simulated parking, prices, rules and capacity. No official
                      approvals or live data.
                    </p>
                  )}
                  {menu === "nav" && (
                    <small>
                      {t("Parking services", "पार्किंग सेवाएँ", "पार्किंग सेवा")}
                    </small>
                  )}
                  {menu === "role" && <small>Switch demo role</small>}
                  {menu !== "demo" &&
                    (menu === "role"
                      ? [links[0], links[4], links[6], links[5]]
                      : links
                    ).map(([url, name, Icon]) => (
                      <Link
                        key={url}
                        href={url}
                        aria-current={url === path ? "page" : undefined}
                        className={url === path ? "lit" : ""}
                      >
                        <Icon />
                        {menu === "role" && url === "/" ? "Driver" : name}
                      </Link>
                    ))}
                  {menu !== "role" && (
                    <>
                      <hr />
                      <button
                        className="text-blue-800"
                        onClick={() => {
                          router.push("/");
                          startTour();
                        }}
                      >
                        <Play />
                        Start Live Demo
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          set("reset");
                        }}
                      >
                        <RotateCcw />
                        Reset Demo
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </header>
      {menu === "reset" && (
        <Modal title="Reset Demo?" close={() => set("")}>
          <p>
            Restore the original lanes and clear this browser’s passes, reports,
            listings and simulation changes.
          </p>
          <div className="row mt-5">
            <button className="btn" onClick={() => set("")}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={() => {
                s.reset();
                set("");
                router.push("/");
              }}
            >
              Reset Demo
            </button>
          </div>
        </Modal>
      )}
      {path === "/" && (
        <nav className="bottomNav">
          {[links[0], links[2], links[3]].map(([url, , Icon], i) => (
            <Link
              href={url}
              key={url}
              onClick={() => {
                if (!i) s.patch({ selected: "" });
              }}
            >
              <Icon />
              {
                [
                  t("Map", "नक्शा", "नकाशा"),
                  t("Pass", "पास", "पास"),
                  t("Share", "शेयर", "शेअर"),
                ][i]
              }
            </Link>
          ))}
          <button onClick={startTour}>
            <Play />
            Live Demo
          </button>
        </nav>
      )}
    </>
  );
}
export default function Shell({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false),
    lang = useGrid((s) => s.lang),
    path = usePathname();
  useEffect(() => {
    function tick() {
      useGrid.getState().tick(Date.now());
    }
    Promise.resolve(useGrid.persist.rehydrate()).finally(() => {
      tick();
      setReady(true);
    });
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  if (!ready)
    return (
      <div className="h-dvh grid place-items-center">
        <div className="brand animate-pulse">
          <span />
          Galli<b>Grid</b>
        </div>
      </div>
    );
  return (
    <>
      <Header key={path} />
      {children}
      <Tour />
    </>
  );
}
