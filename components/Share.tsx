"use client";
import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Store,
  Building2,
  House,
  Plus,
  Trash2,
  SquarePen,
  ShieldCheck,
  Check,
} from "lucide-react";
import {
  type ParkingLane,
  areas,
  vehicles,
  amenities,
  clock,
  hours,
  clamp,
  createLanes,
  hostPoint,
} from "@/lib/data";

import { useGrid, info, active, metrics } from "@/lib/store";
import { Page, Modal, Vehicles, Stat, price } from "./ui";
const Graph = dynamic(() => import("./Graph"), { ssr: false });
function ListingForm({
  lane,
  close,
}: {
  lane?: ParkingLane;
  close: () => void;
}) {
  const s = useGrid(),
    [step, go] = useState(0);
  const [l, set] = useState<ParkingLane>(
    () =>
      lane || {
        ...createLanes(s.now)[0],
        name: "",
        accessible: false,
        demand: 35,
        id: "host-" + s.now,
        area: s.dest.area,
        capacity: 4,
        occupied: 0,
        fee: 20,
        vehicles: [...vehicles],
        listing: { property: "Residence", amenities: [], verified: false },
        sensor: false,
        signal: 0,
        updated: s.now,
        controlled: true,
        entries: 0,
        exits: 0,
        pending: 0,
        confirmed: 0,
      },
  );
  const [space, setSpace] = useState(
    l.capacity - l.occupied - l.pending - Number(active(s)?.lane === l.id),
  );
  const listing = l.listing!;
  function update(p: Partial<ParkingLane>) {
    set({ ...l, ...p });
  }
  const min = Number(active(s)?.lane === l.id);
  function save() {
    const x = {
      ...l,
      name: l.name.trim(),
      accessible: listing.amenities.includes("Accessible"),
      occupied: l.capacity - clamp(space, l.capacity - min) - min,
      pending: 0,
      updated: s.now,
    };
    if (lane)
      s.update(
        l.id,
        lane.area === x.area
          ? x
          : { ...x, vertical: false, p: hostPoint(x.area, s.lanes) },
      );
    else {
      s.patch({
        lanes: [
          ...s.lanes,
          { ...x, vertical: false, p: hostPoint(x.area, s.lanes) },
        ],
      });
    }
    close();
  }
  return (
    <Modal
      title={
        (lane ? "Edit listing" : "List parking") + " · " + (step + 1) + "/3"
      }
      close={close}
    >
      <form
        key={step}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (step < 2) go(step + 1);
          else save();
        }}
      >
        {!step ? (
          <>
            <label className="field">
              Listing name
              <input
                required
                minLength={2}
                maxLength={35}
                pattern=".*[^ ].*"
                placeholder="e.g. Garden Court"
                value={l.name}
                onChange={(e) => update({ name: e.target.value })}
              />
            </label>
            <label className="field">
              Locality
              <select
                value={l.area}
                onChange={(e) =>
                  update({ area: e.target.value as ParkingLane["area"] })
                }
              >
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Property type
              <select
                value={listing.property}
                onChange={(e) =>
                  update({ listing: { ...listing, property: e.target.value } })
                }
              >
                {["Residence", "Shop", "Office"].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <p>
              A simulated entrance will be assigned. Leave out personal or
              financial information.
            </p>
          </>
        ) : step === 1 ? (
          <>
            <div className="two">
              <label className="field">
                Capacity
                <input
                  type="number"
                  min="1"
                  max="100"
                  required
                  value={l.capacity || ""}
                  onChange={(e) => {
                    update({ capacity: +e.target.value });
                    setSpace(+e.target.value - min);
                  }}
                />
              </label>
              <label className="field">
                Available
                <input
                  type="number"
                  min="0"
                  max={l.capacity - min}
                  required
                  value={space}
                  onChange={(e) => setSpace(+e.target.value)}
                />
              </label>
              <label className="field">
                Open hour
                <input
                  type="number"
                  required
                  min={0}
                  max={23}
                  value={l.open}
                  onChange={(e) => update({ open: +e.target.value })}
                />
              </label>
              <label className="field">
                Close hour
                <input
                  type="number"
                  required
                  min={l.open + 1}
                  max={24}
                  value={l.close}
                  onChange={(e) => update({ close: +e.target.value })}
                />
              </label>
            </div>
            <label className="field">
              Hourly rate in ₹
              <input
                type="number"
                min={0}
                max={500}
                required
                value={l.fee}
                onChange={(e) => update({ fee: +e.target.value })}
              />
            </label>
            <small>Simulated local clock starts at 14:00.</small>
          </>
        ) : (
          <>
            <h3>Vehicles</h3>
            {vehicles.map((v) => (
              <label className="row" key={v}>
                {v}
                <input
                  type="checkbox"
                  checked={l.vehicles.includes(v)}
                  onChange={(e) =>
                    update({
                      vehicles: e.target.checked
                        ? [...l.vehicles, v]
                        : l.vehicles.filter((q) => q !== v),
                    })
                  }
                />
              </label>
            ))}
            <h3>Amenities</h3>
            <div className="flex flex-wrap gap-2">
              {amenities.map((a) => (
                <button
                  type="button"
                  key={a}
                  className={
                    "btn small " + (listing.amenities.includes(a) ? "lit" : "")
                  }
                  onClick={() =>
                    update({
                      listing: {
                        ...listing,
                        amenities: listing.amenities.includes(a)
                          ? listing.amenities.filter((q) => q !== a)
                          : [...listing.amenities, a],
                      },
                    })
                  }
                >
                  {a}
                </button>
              ))}
            </div>
            <p>
              {l.name} · {space} available · {price(l)}
            </p>
          </>
        )}
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => (step ? go(step - 1) : close())}
          >
            {step ? "Back" : "Cancel"}
          </button>
          <button
            className="btn primary"
            disabled={step === 2 && !l.vehicles.length}
          >
            {step === 2
              ? lane
                ? "Save listing"
                : "Publish listing"
              : "Continue"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export default function Share({ owner = false }: { owner?: boolean }) {
  const s = useGrid(),
    [area, set] = useState("All areas"),
    [only, toggle] = useState(false),
    [edit, form] = useState<ParkingLane | "new">(),
    [remove, ask] = useState<ParkingLane>();
  const privateLanes = s.lanes.filter((l) => l.listing),
    lanes = privateLanes
      .filter(
        (l) =>
          owner ||
          ((area === "All areas" || area === l.area) &&
            l.vehicles.includes(s.vehicle) &&
            (!only || info(s, l).free > 0)),
      )
      .reverse();
  const bookings = s.passes.filter((p) => p.private);
  const totals = metrics(s, lanes);
  return (
    <Page
      label="Galli-Share • Private parking simulation"
      title={owner ? "Owner dashboard" : "Galli-Share"}
      action={
        owner ? (
          <button className="btn primary" onClick={() => form("new")}>
            <Plus size={18} />
            List new space
          </button>
        ) : (
          <Link href="/owner" className="btn">
            <House size={17} />
            Host parking
          </Link>
        )
      }
    >
      {owner ? (
        <>
          <div className="stats mb-4">
            <Stat label="Listings" n={lanes.length} />
            <Stat label="Open spots" n={totals.free} />
            <Stat label="Bookings" n={bookings.length} />
            <Stat
              label="Simulated earnings"
              n={bookings.reduce(
                (a, p) => a + (p.fee * (p.end - p.start)) / 3600000,
                0,
              )}
              suffix=" INR"
            />
          </div>
          <div className="two mb-6">
            <Graph
              title="Occupancy by listing"
              unit="Occupied %"
              data={lanes.map((l) => ({
                name: l.name,
                value: metrics(s, [l]).util,
              }))}
              type="bar"
            />
            <section className="blockPanel max-h-72 overflow-auto">
              <h3>Booking history</h3>
              {bookings.length ? (
                bookings.map((p) => (
                  <div className="row mt-4" key={p.id}>
                    <span>
                      {p.name}
                      <small className="block">
                        {clock(p.start)} · {p.ended ? "Ended" : "Active"}
                      </small>
                    </span>
                    ₹{((p.end - p.start) / 3600000) * p.fee}
                  </div>
                ))
              ) : (
                <>
                  <p className="my-4">
                    No demo reservations yet. A confirmed private booking
                    appears here.
                  </p>
                  <Link className="btn" href="/share">
                    Browse Galli-Share
                  </Link>
                </>
              )}
            </section>
          </div>
        </>
      ) : (
        <div className="row flex-wrap mb-5 gap-4">
          <div className="w-full max-w-sm">
            <Vehicles />
          </div>
          <select
            aria-label="Area"
            value={area}
            className="input"
            onChange={(e) => set(e.target.value)}
          >
            {["All areas", ...areas].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={only}
              onChange={(e) => toggle(e.target.checked)}
            />
            Available now
          </label>
        </div>
      )}
      {!lanes.length && <p>No matching listings.</p>}
      <div className="listingGrid">
        {lanes.map((l) => {
          const i = info(s, l),
            listing = l.listing!,
            Icon =
              listing.property === "Shop"
                ? Store
                : listing.property === "Office"
                  ? Building2
                  : House;
          return (
            <section key={l.id} className="blockPanel stack">
              <div className="row">
                <span className="property">
                  <Icon />
                </span>
                <span className="tag">
                  <ShieldCheck />
                  {listing.verified ? "Demo verified" : "Self-listed"}
                </span>
              </div>
              <div>
                <h2 className="break-words">{l.name}</h2>
                <p>
                  {listing.property} · {l.area} · ~{i.d} m{" "}
                  {l.area !== s.dest.area && "to centre"}
                </p>
              </div>
              <div className="row">
                <b style={{ color: i.color }}>
                  {i.free} / {l.capacity} ·{" "}
                  {i.status === "Open" ? (i.free ? "Open" : "Full") : i.status}
                </b>
                <b>{price(l)}</b>
              </div>
              <small>
                {hours(l)} · {l.vehicles.join(", ")}
              </small>
              <div className="flex flex-wrap gap-2">
                {listing.amenities.map((a) => (
                  <span className="tag" key={a}>
                    <Check />
                    {a}
                  </span>
                ))}
              </div>
              {owner ? (
                <>
                  <div className="segments">
                    {["Open", "Full", "Closed"].map((v) => (
                      <button
                        key={v}
                        aria-pressed={
                          v ===
                          (l.status === "Closed"
                            ? "Closed"
                            : i.free
                              ? "Open"
                              : "Full")
                        }
                        onClick={() =>
                          s.update(l.id, {
                            status: v === "Closed" ? "Closed" : "Open",
                            pending: 0,
                            occupied:
                              v === "Full"
                                ? l.capacity
                                : v === "Open"
                                  ? 0
                                  : l.occupied + l.pending,
                          })
                        }
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <div className="row">
                    <button className="btn" onClick={() => form(l)}>
                      <SquarePen size={15} />
                      Edit
                    </button>
                    <button
                      className="icon"
                      title={
                        i.session
                          ? "End active session first"
                          : "Delete listing"
                      }
                      disabled={i.session}
                      onClick={() => ask(l)}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </>
              ) : (
                <Link className="btn" href={"/lane/" + l.id}>
                  {i.free ? "View & reserve" : "View details"}
                </Link>
              )}
            </section>
          );
        })}
      </div>
      {edit && (
        <ListingForm
          lane={edit === "new" ? undefined : edit}
          close={() => form(undefined)}
        />
      )}
      {remove && (
        <Modal close={() => ask(undefined)} title="Delete listing?">
          <p>{remove.name} will leave Galli-Share and the parking map.</p>
          <button
            className="btn mt-4"
            onClick={() => {
              s.patch({
                lanes: s.lanes.filter((l) => l.id !== remove.id),
                selected: "",
                hardware: "01",
              });
              ask(undefined);
            }}
          >
            Delete listing
          </button>
        </Modal>
      )}
    </Page>
  );
}
