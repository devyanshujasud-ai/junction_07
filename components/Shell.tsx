"use client";
import "./header.css";
import { useRef, useState, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Globe,
  Check,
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
  ShieldCheck,
  RotateCcw,
  Info,
  Play,
  X,
} from "lucide-react";
import { useGrid, active, type Lang } from "@/lib/store";
import { SearchBox, langs, useT, Modal } from "./ui";
import Tour, { startTour } from "./Tour";

function Header() {
  const path = usePathname(),
    router = useRouter(),
    s = useGrid(),
    t = useT(),
    [menu, set] = useState(""),
    languageButton = useRef<HTMLButtonElement>(null),
    choices = useRef<HTMLDivElement>(null);
  const links = [
    ["/", t("Parking map", "पार्किंग का नक्शा", "पार्किंग नकाशा"), Map],
    [
      "/find",
      t("Quick finder & QR", "तुरंत खोज और QR", "झटपट शोध आणि QR"),
      ScanQrCode,
    ],
    ["/pass", t("Parking pass", "पार्किंग पास", "पार्किंग पास"), TicketCheck],
    ["/share", t("Galli-Share", "गली-शेयर", "गल्ली-शेअर"), Store],
    ["/owner", t("Parking owner", "पार्किंग मालिक", "पार्किंग मालक"), House],
    ["/hardware", t("ESP32 parking", "ESP32 पार्किंग", "ESP32 पार्किंग"), Radio],
    [
      "/dashboard",
      t("Municipal operator", "नगर निगम ऑपरेटर", "महापालिका ऑपरेटर"),
      PanelsTopLeft,
    ],
    ["/gates", t("GateShield", "गेट सुरक्षा", "प्रवेशद्वार सुरक्षा"), ShieldCheck],
    [
      "/impact",
      t("Impact simulator", "प्रभाव का अनुमान", "परिणामांचा अंदाज"),
      ChartNoAxesCombined,
    ],
    [
      "/about",
      t("About GalliGrid", "GalliGrid के बारे में", "GalliGrid विषयी"),
      Info,
    ],
  ] as const;
  const role = links.slice(4, 8).find((l) => l[0] === path);
  const toggle = (name: string) => set(menu === name ? "" : name);
  const RoleIcon = role?.[2] || UserRound;
  useEffect(() => {
    if (menu === "lang")
      choices.current
        ?.querySelector<HTMLButtonElement>("[aria-pressed=true]")
        ?.focus({ preventScroll: true });
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape" && menu) {
        set("");
        if (menu === "lang") languageButton.current?.focus();
      }
    }
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [menu]);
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
          <button
            className="demoChip"
            aria-expanded={menu === "demo"}
            onClick={() => toggle("demo")}
          >
            <i />
            {path === "/hardware"
              ? "USB"
              : t("Demo mode", "डेमो मोड", "डेमो मोड")}
          </button>
          {active(s) && (
            <Link
              className="activePass"
              href="/pass"
              aria-label={t("Active pass", "सक्रिय पास", "सक्रिय पास")}
            >
              <TicketCheck />
            </Link>
          )}
          <button
            ref={languageButton}
            aria-label={t("Language", "भाषा", "भाषा")}
            aria-expanded={menu === "lang"}
            className="lang"
            onClick={() => toggle("lang")}
          >
            <Globe size={17} />
            <span lang={s.lang}>{s.lang === "en" ? "EN" : langs[s.lang]}</span>
            <ChevronDown size={14} />
          </button>
          <em />
          <button
            aria-label={t("Switch role", "भूमिका बदलें", "भूमिका बदला")}
            className="role"
            aria-expanded={menu === "role"}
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
              aria-label={t("Dismiss", "बंद करें", "बंद करा")}
              onClick={() => set("")}
            />
            <div
              ref={choices}
              className={"flyout panel " + menu}
              onClick={() => set("")}
              onKeyDown={(e) => {
                if (menu !== "lang") return;
                if (e.key === "Tab") {
                  set("");
                  languageButton.current?.focus();
                  return;
                }
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                e.preventDefault();
                const options = Array.from(
                  e.currentTarget.querySelectorAll("button"),
                );
                const index = options.indexOf(e.target as HTMLButtonElement);
                options[
                  (index + (e.key === "ArrowDown" ? 1 : -1) + options.length) %
                    options.length
                ]?.focus();
              }}
            >
              {menu === "lang" ? (
                (Object.keys(langs) as Lang[]).map((k) => (
                  <button
                    key={k}
                    lang={k}
                    aria-pressed={s.lang === k}
                    className={s.lang === k ? "lit" : ""}
                    onClick={() => {
                      s.patch({ lang: k });
                      languageButton.current?.focus();
                    }}
                  >
                    {langs[k]}
                    {s.lang === k && <Check aria-hidden size={16} />}
                  </button>
                ))
              ) : (
                <>
                  {menu === "demo" && (
                    <p>
                      {path === "/hardware"
                        ? t(
                            "Only this tab reads your connected ESP32. Preview and city data are simulated.",
                            "केवल यह टैब आपके ESP32 से डेटा पढ़ता है। पूर्वावलोकन और शहर के आँकड़े डेमो हैं।",
                            "फक्त हा टॅब तुमच्या ESP32 वरून माहिती वाचतो. पूर्वावलोकन आणि शहराची माहिती नमुना आहे.",
                          )
                        : t(
                            "Simulated parking, prices, rules and capacity. No official approvals or live data.",
                            "पार्किंग, शुल्क, नियम और क्षमता के आँकड़े केवल डेमो के लिए हैं। कोई आधिकारिक स्वीकृति या लाइव डेटा नहीं है।",
                            "पार्किंग, शुल्क, नियम आणि क्षमता यांची माहिती फक्त डेमोसाठी आहे. अधिकृत मंजुरी किंवा थेट डेटा नाही.",
                          )}
                    </p>
                  )}
                  {menu === "nav" && (
                    <small>
                      {t("Parking services", "पार्किंग सेवाएँ", "पार्किंग सेवा")}
                    </small>
                  )}
                  {menu === "role" && (
                    <small>
                      {t(
                        "Switch demo role",
                        "डेमो की भूमिका बदलें",
                        "डेमोमधील भूमिका बदला",
                      )}
                    </small>
                  )}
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
                        {menu === "role" && url === "/"
                          ? t("Driver", "चालक", "चालक")
                          : name}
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
                        {t("Start Live Demo", "डेमो शुरू करें", "डेमो सुरू करा")}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          set("reset");
                        }}
                      >
                        <RotateCcw />
                        {t("Reset Demo", "डेमो रीसेट करें", "डेमो रीसेट करा")}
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
        <Modal
          title={t("Reset Demo?", "डेमो रीसेट करें?", "डेमो रीसेट करायचा?")}
          close={() => set("")}
        >
          <p>
            {t(
              "Restore the original lanes and clear this browser’s passes, reports, listings and simulation changes.",
              "मूल गलियाँ बहाल करें और इस ब्राउज़र से पास, रिपोर्ट, लिस्टिंग और डेमो के बदलाव हटाएँ।",
              "मूळ गल्ल्या पुन्हा दाखवा आणि या ब्राउझरमधील पास, अहवाल, नोंदी व डेमोमधील बदल हटवा.",
            )}
          </p>
          <div className="row mt-5">
            <button className="btn" onClick={() => set("")}>
              {t("Cancel", "रद्द करें", "रद्द करा")}
            </button>
            <button
              className="btn primary"
              onClick={() => {
                s.reset();
                s.patch({ lang: s.lang });
                set("");
                router.push("/");
              }}
            >
              {t("Reset Demo", "डेमो रीसेट करें", "डेमो रीसेट करा")}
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
            {t("Live Demo", "लाइव डेमो", "थेट डेमो")}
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
