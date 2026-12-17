import Link from "next/link";
import { Page } from "./ui";
const text = [
  [
    "The problem",
    "Drivers search the main commercial roads of Sitabuldi, Dharampeth and Sadar while usable side lanes may sit empty. A spare space is only useful if drivers know when parking is permitted.",
  ],
  [
    "The solution",
    "GalliGrid ranks eligible lanes by walking distance (35%), available share (25%), confidence (20%), cost (10%) and lower demand (10%). QR signs and a three-language finder make discovery accessible without installing an app.",
  ],
  [
    "Software first",
    "One local simulation feeds the map, voluntary check-ins, expiring community reports and municipal view. Optional ESP32 counters distinguish moving traffic from parked cars. ₹800–₹1,500 is an indicative electronics estimate requiring validation, excluding installation and maintenance.",
  ],
  [
    "Residents and privacy",
    "Hosts opt in to Galli-Share and control their hours. Keep driveways and emergency routes clear. This browser retains demo activity until reset. Position is used only on the map. Optional voice recognition may use your browser provider’s servers.",
  ],
  [
    "Social impact",
    "Reduce search trips, improve access for visitors and keep pedestrian routes clear. Measure any extra traffic and noise in residential lanes before expanding.",
  ],
  [
    "Scaling beyond the prototype",
    "Replace schematic streets with surveyed geometry and audited rules. Connect role-based services for bookings and signed sensor updates. Expand one locality at a time with resident feedback and independent access checks.",
  ],
];
export default function About() {
  return (
    <Page
      label="GalliGrid • Nagpur, Maharashtra"
      title="Find a Galli. Free the Main Road."
      action={
        <Link href="/impact" className="btn primary">
          Explore impact
        </Link>
      }
    >
      <div className="two">
        {text.map(([k, v]) => (
          <section key={k} className="blockPanel">
            <h3>{k}</h3>
            <p className="mt-2">{v}</p>
          </section>
        ))}
      </div>
      <section className="blockPanel stack mt-5">
        <h2>Proposed pilot</h2>
        {[
          "Start with manual verification and community reports on 5–10 eligible lanes around Sitabuldi.",
          "Add sensors and LED beacons at selected junctions. Compare movement estimates with observed parking.",
          "Expand into Dharampeth and Sadar, onboard willing private hosts and explore municipal integration.",
        ].map((v, i) => (
          <p key={v}>
            <b className="text-blue-800">Phase {i + 1} · </b>
            {v}
          </p>
        ))}
        <p>
          Count main-road parked vehicles and side-lane utilisation at fixed
          intervals. Time search-to-park trips, compare availability predictions
          with manual counts, and log resident complaints and emergency access
          compliance. Compare matched periods against untreated streets.
        </p>
        <small>
          Independent simulation. No official affiliation, parking approvals or
          measured results.
        </small>
      </section>
    </Page>
  );
}
