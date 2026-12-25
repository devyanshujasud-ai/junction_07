"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import { amount } from "@/lib/penalties";
import { Split, Warning } from "./GatePenalty";
import { useRouter, useSearchParams } from "next/navigation";
import { QRCodeCanvas } from "qrcode.react";
import {
  TriangleAlert,
  Navigation,
  TicketCheck,
  Download,
  ShieldCheck,
  Clock3,
  MessagesSquare,
  MapPin,
  Plus,
  CheckCircle,
  Radio,
} from "lucide-react";
import {
  type ParkingLane,
  reportTypes,
  age,
  hours,
  clock,
  mins,
} from "@/lib/data";
import { bayName, exclusions, openCase, supportsGates } from "@/lib/gates";
import { active, useGrid, info, hour, laneBays } from "@/lib/store";
import { Page, Vehicles, navigate, Confidence, price, useT } from "./ui";
import { CityMap } from "./Home";

export function Reports({
  lane: l,
  manage = false,
}: {
  lane: ParkingLane;
  manage?: boolean;
}) {
  const s = useGrid(),
    i = info(s, l),
    [msg, set] = useState("");
  return (
    <section className="blockPanel stack">
      <h3>
        <MessagesSquare />
        Community updates
      </h3>
      {i.reports.length ? (
        i.reports.map((r, n) => (
          <div className="row" key={n}>
            <span>
              {r.type} {r.mine && "· You"}
            </span>
            <small>{age(r.at, s.now)}</small>
          </div>
        ))
      ) : (
        <p>No reports in the last 10 minutes.</p>
      )}
      {!manage && (
        <>
          <hr />
          <small>Report what you see · expires in 10 minutes</small>
          <div className="flex gap-2 flex-wrap">
            {reportTypes.map((type, n) => (
              <button
                className="btn small"
                key={n}
                onClick={() =>
                  set(s.report(l.id, type) || "Report recorded · " + type)
                }
              >
                {
                  [
                    "Report available",
                    "Report full",
                    "Road blocked",
                    "Parking restriction",
                    "Incorrect information",
                  ][n]
                }
              </button>
            ))}
          </div>
          <small role="status">{msg}</small>
        </>
      )}
    </section>
  );
}
export function LanePage({ id }: { id: string }) {
  const s = useGrid(),
    l = s.lanes.find((l) => l.id === id),
    router = useRouter(),
    t = useT();
  const [duration, set] = useState(1),
    [msg, notice] = useState(""),
    [pay, setPay] = useState(false);
  if (!l) return <Empty title="Lane not found" />;
  const i = info(s, l);
  const suggestion =
    i.layout && i.reason === "Eligible" && !active(s)
      ? laneBays(s, l).available[0]
      : undefined;
  function checkIn() {
    const error = s.book(id, duration);
    if (error) notice(error);
    else router.push("/pass");
  }
  return (
    <Page
      label={
        l.area +
        " • " +
        (l.listing ? "Galli-Share" : "Public parking") +
        " • Simulation"
      }
      title={l.name}
      action={
        <button
          className="btn"
          onClick={() => {
            s.patch(navigate(s, l));
            router.push("/");
          }}
        >
          <Navigation size={17} />
          {t("Navigate", "रास्ता", "मार्ग")}
        </button>
      }
    >
      <div className="split">
        <div className="stack content-start">
          <div className="mapFrame">
            <CityMap mini lane={l} destination={navigate(s, l).dest} />
          </div>
          <section className="blockPanel stack">
            <div className="row">
              <h3>Parking rules</h3>
              <span className="tag">{hours(l)}</span>
            </div>
            <small>
              Simulated local time ·{" "}
              {String(Math.floor(hour(s))).padStart(2, "0")}:
              {String(Math.floor(hour(s) * 60) % 60).padStart(2, "0")}
            </small>
            <p>
              {l.vehicles.join(" · ")}
              {l.accessible && " · Accessible"}
            </p>
            {l.listing && (
              <p>
                {l.listing.property} · {l.listing.amenities.join(" · ")} ·{" "}
                {l.listing.verified ? "Demo verified" : "Self-listed"}
              </p>
            )}
            <p>
              {l.oddEven
                ? "Odd dates on the left, even dates on the right. "
                : "Use marked bays only. "}
              Keep gates, footpaths and turning areas clear.
            </p>
            <div className="alert">
              <TriangleAlert />
              Always leave emergency access clear. Simulated eligibility only.
              Check street signs and local rules.
            </div>
          </section>
        </div>
        <div className="stack content-start">
          <section className="blockPanel stack">
            <div className="row">
              <h2 style={{ color: i.color }}>
                {i.free}{" "}
                <small>
                  / {l.capacity} {t("available", "उपलब्ध", "उपलब्ध")}
                </small>
              </h2>
              <Confidence lane={l} />
            </div>
            <div>
              <div className="meter">
                <i style={{ width: (100 * i.count) / l.capacity + "%" }} />
              </div>
              <div className="row mt-2">
                <small>{i.count} occupied</small>
                <small>{Math.round((i.count * 100) / l.capacity)}%</small>
              </div>
            </div>
            <div className="row">
              <span>
                <MapPin className="inline mr-1" size={16} />~{i.d} m ·{" "}
                {mins(i.d)} min walk
              </span>
              <b>{price(l)}</b>
            </div>
            <div className="row">
              <small>
                <Radio className="inline mr-1" size={16} />
                {i.source} · {age(i.last, s.now)}
              </small>
              <span className="tag" style={{ color: i.color }}>
                {i.reason}
              </span>
            </div>
            {supportsGates(l) && (
              <div className="stack gap-1">
                <Link className="btn" href={"/gates?lane=" + l.id}>
                  <ShieldCheck size={17} />
                  GateShield · Gate access
                </Link>
                {i.layout && (
                  <small>
                    {i.layout.zones.size} protected bays excluded
                    {suggestion !== undefined
                      ? " · Suggested bay " + bayName(suggestion)
                      : ""}
                  </small>
                )}
              </div>
            )}
            <Vehicles compact />
            {l.listing && (
              <>
                <label className="field">
                  Reserve from now
                  <select
                    value={duration}
                    onChange={(e) => {
                      set(+e.target.value);
                      setPay(false);
                    }}
                  >
                    {[1, 2, 3, 4, 6, 8].map((h) => (
                      <option key={h} value={h}>
                        {h} hr · ₹{h * l.fee}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="row">
                  <b>Total · ₹{duration * l.fee}</b>
                  <small>Simulated UPI only</small>
                </div>
              </>
            )}
            {active(s) ? (
              <Link href="/pass" className="btn primary">
                View active pass
              </Link>
            ) : (
              <>
                <button
                  className="btn primary"
                  disabled={i.reason !== "Eligible"}
                  onClick={() => (l.listing && !pay ? setPay(true) : checkIn())}
                >
                  <TicketCheck size={19} />
                  {l.listing
                    ? pay
                      ? "Confirm demo UPI · ₹" + duration * l.fee
                      : "Reserve space"
                    : t("Check in", "चेक इन करें", "चेक इन करा")}
                </button>
                <small>
                  {l.listing
                    ? "Simulated reservation and payment. No money will be taken."
                    : t(
                        "Reports a one-hour session. No space is reserved.",
                        "एक घंटे का सत्र। जगह आरक्षित नहीं है।",
                        "एक तासाचे सत्र. जागा राखीव नाही.",
                      )}
                </small>
              </>
            )}
            {msg && <p className="text-amber-800">{msg}</p>}
          </section>
          <Reports lane={l} />
        </div>
      </div>
    </Page>
  );
}
export function Empty({ title }: { title: string }) {
  return (
    <div className="page">
      <div className="blockPanel stack text-center max-w-md mx-auto justify-items-center py-12">
        <TicketCheck className="text-blue-800" size={40} />
        <h2>{title}</h2>
        <Link className="btn primary" href="/">
          Find parking
        </Link>
      </div>
    </div>
  );
}
export function downloadQR(
  canvas: HTMLCanvasElement | null,
  lines: string[],
  name: string,
) {
  if (!canvas) return;
  const output = document.createElement("canvas");
  output.width = 800;
  output.height = 640 + lines.length * 44;
  const ctx = output.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 800, output.height);
  ctx.textAlign = "center";
  ctx.font = "bold 48px Arial";
  ctx.fillStyle = "#0758a5";
  ctx.fillText("GalliGrid", 400, 80);
  ctx.drawImage(canvas, 190, 120, 420, 420);
  lines.forEach((line, n) => {
    ctx.fillStyle = "#152e49";
    ctx.font = n ? "25px Arial" : "bold 33px Arial";
    ctx.fillText(line, 400, 605 + 44 * n, 750);
  });
  const link = document.createElement("a");
  link.download = name + ".png";
  link.href = output.toDataURL();
  link.click();
}
export function PassPage() {
  const s = useGrid(),
    qr = useRef<HTMLCanvasElement>(null),
    [msg, set] = useState(""),
    t = useT();
  const id = useSearchParams().get("id");
  const sample = id?.startsWith("DEMO-")
    ? s.penalties.find((f) => f.passId === id)
    : undefined;
  if (sample)
    return (
      <main className="page">
        <article className="ticket">
          <span className="eyebrow">GateShield · Sample parking pass</span>
          <h1>{s.lanes.find((l) => l.id === sample.lane)?.name}</h1>
          <p>
            {sample.passId} · Reported bay {bayName(sample.bay)}
          </p>
          <div className="my-5">
            <Split receipt={sample} />
          </div>
          <div className="row mb-5">
            <b>Pass total · Fine only</b>
            <strong>₹{amount(sample)}</strong>
          </div>
          <Link
            className="btn"
            href={"/gates?lane=" + sample.lane + "&slot=" + sample.slot}
          >
            Back to GateShield
          </Link>
        </article>
      </main>
    );
  const p = id ? s.passes.find((q) => q.id === id) : s.passes[0];
  if (!p)
    return (
      <Empty
        title={
          id
            ? "Demo pass details are local to the issuing browser"
            : t("No parking pass yet", "अभी कोई पास नहीं", "अद्याप पास नाही")
        }
      />
    );
  const alertGate = s.gates.find(
    (g) => openCase(g)?.match === p.id && openCase(g)?.stage === "driver",
  );
  const protectedGate = s.gates.find(
    (g) =>
      g.verified &&
      g.lane === p.lane &&
      p.bay !== undefined &&
      exclusions(g, s.lanes.find((l) => l.id === p.lane)?.capacity ?? 0).has(
        p.bay,
      ),
  );
  const gate = alertGate ?? protectedGate;
  const valid = p.id === active(s)?.id,
    expiry = p.ended || p.end;
  const status = valid
    ? t("Active", "सक्रिय", "सक्रिय")
    : expiry === p.end
      ? "Expired"
      : "Ended";
  const time = Math.max(0, Math.ceil((expiry - s.now) / 1000));
  const fee = p.fee * Math.ceil((p.end - p.start) / 3600000);
  const penalties = s.penalties.filter((f) => f.passId === p.id);
  const fines = penalties.reduce((sum, f) => sum + amount(f), 0);
  const alert = alertGate?.incident;
  const lines = [
    p.name,
    p.id + " · " + status + " · " + p.vehicle,
    clock(p.start) + " – " + clock(expiry) + " IST · ₹" + fee,
    ...(fines
      ? [
          "GateShield fines ₹" + fines + " · Total ₹" + (fee + fines),
          "Operator ₹" +
            penalties.reduce((sum, f) => sum + f.operator, 0) +
            " · Residents ₹" +
            penalties.reduce((sum, f) => sum + f.resident, 0),
        ]
      : []),
    "Demo only. No parking authorization or towing protection.",
  ];
  return (
    <main className="page">
      <article className="ticket">
        <div className="row">
          <span className="eyebrow">
            {p.private ? "Private gate pass" : "Parking pass"}
          </span>
          <span className="tag">{status}</span>
        </div>
        <h1>{p.name}</h1>
        <small>
          {p.id} · {p.vehicle}
        </small>
        {valid && p.bay !== undefined && (
          <Link
            className="btn mt-3"
            href={
              "/gates?role=Driver&lane=" +
              p.lane +
              (gate ? "&slot=" + gate.slot : "")
            }
          >
            <ShieldCheck size={16} />
            {alertGate
              ? "Gate blocked · Review alert"
              : protectedGate
                ? "Bay protected · Check access"
                : "GateShield · Bay " + bayName(p.bay)}
          </Link>
        )}
        <div className="row my-6">
          {[
            ["Check-in", clock(p.start)],
            [valid ? "Expires" : "Ended", clock(expiry)],
            [fines ? "Est. total" : "Est. fee", "₹" + (fee + fines)],
          ].map(([k, v]) => (
            <div className="stack gap-1" key={k}>
              <small>{k}</small>
              <b>{v}</b>
            </div>
          ))}
        </div>
        {valid &&
          alert?.penaltyId &&
          !penalties.some((f) => f.id === alert.penaltyId) && (
            <div className="mb-4">
              <Warning alert={alert} now={s.now} />
            </div>
          )}
        {fines > 0 && (
          <div className="stack mb-4">
            <p>
              Parking ₹{fee} + GateShield fines ₹{fines}
            </p>
            {penalties.map((f) => (
              <Split receipt={f} key={f.id} />
            ))}
          </div>
        )}
        <div className="stub">
          <QRCodeCanvas
            ref={qr}
            value={window.location.origin + "/pass?id=" + p.id}
            size={384}
            marginSize={4}
            style={{ width: 158, height: 158, borderRadius: 12 }}
          />
          <div>
            {valid ? (
              <>
                <small>Time remaining</small>
                <h2>
                  {[
                    Math.floor(time / 3600),
                    Math.floor(time / 60) % 60,
                    time % 60,
                  ]
                    .map((v) => String(v).padStart(2, "0"))
                    .join(":")}
                </h2>
              </>
            ) : (
              <CheckCircle size={30} />
            )}
            <small className="block mt-3">
              {p.private ? "Demo UPI confirmed" : "Reported session"}
            </small>
          </div>
        </div>
        {valid && (
          <div className="flex gap-2 my-3">
            <button
              className="btn flex-1"
              onClick={() =>
                set(
                  s.extend()
                    ? "Extended by 1 hour"
                    : "Cannot extend beyond opening hours or during restrictions.",
                )
              }
            >
              <Plus size={16} />
              Extend 1h
            </button>
            <button
              className="btn flex-1"
              onClick={() => {
                s.end();
                set("Session ended");
              }}
            >
              {t("End parking", "पार्किंग समाप्त करें", "पार्किंग संपवा")}
            </button>
          </div>
        )}
        <button
          className="btn primary w-full"
          onClick={() => downloadQR(qr.current, lines, p.id)}
        >
          <Download size={17} />
          Download pass
        </button>
        <p className="mt-3" role="status">
          {msg}
        </p>
        <div className="alert mt-3">
          <ShieldCheck />
          Demonstration only. This pass provides no legal authorisation or
          protection from towing.
        </div>
        <small className="flex items-center justify-center gap-1 mt-3">
          <Clock3 size={13} /> Times in IST · Pass saved on this browser
        </small>
      </article>
    </main>
  );
}
