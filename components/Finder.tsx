"use client";
import { useRef, useState } from "react";
import { Mic, Download, Navigation, MapPinned } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import Link from "next/link";
import { destinations, mins, defaults } from "@/lib/data";
import { rank, info, useGrid, type Lang } from "@/lib/store";
import { langs, localName, SearchBox, Vehicles, useT } from "./ui";
import { downloadQR } from "./Parking";

type Recognition = {
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: (event: { results: { transcript: string }[][] }) => void;
  onerror: () => void;
  onend: () => void;
};
type VoiceWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
export function Finder() {
  const s = useGrid(),
    t = useT(),
    [found, setFound] = useState(false),
    [voice, set] = useState(""),
    qr = useRef<HTMLCanvasElement>(null),
    mic = useRef<Recognition | null>(null);
  function speak() {
    if (voice === "listen") {
      mic.current?.stop();
      return;
    }
    const w = window as VoiceWindow,
      Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognition) {
      set("error");
      return;
    }
    try {
      const rec = new Recognition();
      mic.current = rec;
      rec.lang = s.lang + "-IN";
      rec.onresult = (e) => {
        const q = e.results[0][0].transcript.toLowerCase();
        const d =
          destinations
            .slice()
            .reverse()
            .find((d) =>
              [d.name, d.hi, d.mr].some((n) => q.includes(n.toLowerCase())),
            ) ||
          destinations
            .slice(0, 3)
            .find(
              (d) =>
                q.includes(d.area.toLowerCase()) ||
                q.includes(d.mr.split(" ")[0]),
            );
        if (!d) {
          set("error");
          return;
        }
        s.patch({ dest: d, selected: "" });
        set("ok");
        setFound(true);
      };
      rec.onerror = () => set("error");
      rec.onend = () => set((v) => (v === "listen" ? "" : v));
      rec.start();
      set("listen");
    } catch {
      set("error");
    }
  }
  const l = rank({ ...s, filters: defaults }).sort(
      (a, b) => info(s, a).d - info(s, b).d,
    )[0],
    i = l && info(s, l);
  return (
    <main className="page max-w-2xl stack">
      <h1>{t("Quick parking finder", "आसान पार्किंग खोज", "सोपा पार्किंग शोध")}</h1>
      <div className="blockPanel stack">
        <h3>1 · {t("Choose language", "भाषा चुनें", "भाषा निवडा")}</h3>
        <div className="segments">
          {Object.entries(langs).map(([code, label]) => (
            <button
              key={code}
              aria-pressed={code === s.lang}
              onClick={() => s.patch({ lang: code as Lang })}
            >
              {label}
            </button>
          ))}
        </div>
        <h3>
          2 · {t("Vehicle and destination", "वाहन और स्थान", "वाहन आणि ठिकाण")}
        </h3>
        <Vehicles />
        <SearchBox simple />
        <div className="flex gap-2 flex-wrap">
          {destinations.slice(0, 5).map((d) => (
            <button
              key={d.name}
              className={"btn small " + (s.dest.name === d.name ? "lit" : "")}
              onClick={() => s.patch({ dest: d, selected: "" })}
            >
              {localName(d, s.lang)}
            </button>
          ))}
        </div>
        <div className="row justify-start gap-4">
          <button className="mic" aria-label="Voice search" onClick={speak}>
            <Mic size={28} />
          </button>
          <p>
            {voice === "error"
              ? t(
                  "Voice unavailable or unclear. Type or choose a place.",
                  "आवाज़ समझ नहीं आई। स्थान लिखें या चुनें।",
                  "आवाज समजला नाही. ठिकाण लिहा किंवा निवडा.",
                )
              : voice === "listen"
                ? t("Listening…", "सुन रहे हैं…", "ऐकत आहे…")
                : t(
                    "“Find parking near Sitabuldi.”",
                    "“सीताबर्डी के पास पार्किंग ढूंढो।”",
                    "“सीताबर्डीजवळ पार्किंग शोधा.”",
                  )}
          </p>
        </div>
        <button className="btn primary min-h-14" onClick={() => setFound(true)}>
          <MapPinned size={20} />3 ·{" "}
          {t("Find nearest parking", "नज़दीकी पार्किंग खोजें", "जवळची पार्किंग शोधा")}
        </button>
        {found &&
          (l ? (
            <article className="blockPanel stack border-cyan-800">
              <h2>{l.name}</h2>
              <b className="text-green-800">
                {i.free} {t("spaces available", "जगह उपलब्ध", "जागा उपलब्ध")}
              </b>
              <p>
                ~{i.d} m · {mins(i.d)} {t("min walk", "मिनट पैदल", "मिनिटे चालत")}{" "}
                ·{" "}
                {l.fee
                  ? "₹" + l.fee + t("/hr", "/घंटा", "/तास")
                  : t("Free", "मुफ़्त", "मोफत")}
              </p>
              <Link
                className="btn"
                href="/"
                onClick={() => s.patch({ selected: l.id, filters: defaults })}
              >
                <Navigation size={18} />
                {t("Show walking route", "पैदल रास्ता देखें", "चालण्याचा मार्ग पहा")}
              </Link>
            </article>
          ) : (
            <p>
              {t(
                "No suitable parking. Try another area.",
                "जगह नहीं है। दूसरी जगह चुनें।",
                "जागा नाही. दुसरा भाग निवडा.",
              )}
            </p>
          ))}
        <small>
          {t(
            "Simulated parking. Check posted signs before parking.",
            "यह केवल डेमो है। पार्किंग से पहले संकेत देखें।",
            "ही फक्त प्रात्यक्षिक माहिती आहे. पार्किंगपूर्वी फलक तपासा.",
          )}
        </small>
      </div>
      <div className="blockPanel text-center stack justify-items-center">
        <h3>
          {t(
            "Scan to find parking",
            "पार्किंग के लिए स्कैन करें",
            "पार्किंगसाठी स्कॅन करा",
          )}
        </h3>
        <QRCodeCanvas
          ref={qr}
          value={window.location.origin + "/find"}
          size={420}
          marginSize={4}
          style={{ width: 155, height: 155, borderRadius: 10 }}
        />
        <button
          className="btn"
          onClick={() =>
            downloadQR(
              qr.current,
              [
                "Find a Galli. Free the Main Road.",
                "Scan for parking · पार्किंग के लिए स्कैन करें",
                "पार्किंगसाठी स्कॅन करा · No app needed",
                "Nagpur · Demonstration only",
              ],
              "GalliGrid-sign",
            )
          }
        >
          <Download size={17} />
          {t(
            "Download roadside QR sign",
            "क्यूआर साइन डाउनलोड करें",
            "QR फलक डाउनलोड करा",
          )}
        </button>
      </div>
    </main>
  );
}
