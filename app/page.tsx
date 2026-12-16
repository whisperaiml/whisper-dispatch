"use client";
import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Truck,
  Radio,
  Phone,
  MapPin,
  Route,
  Clock,
  ChevronRight,
  Check,
  ExternalLink,
  SlidersHorizontal,
  Hotel,
  Navigation,
  Maximize2,
  X,
  ParkingSquare,
  Headphones,
  ArrowRight,
  RotateCcw,
  Play,
  ListChecks,
  CheckCircle2,
  LocateFixed,
} from "lucide-react";
import {
  origins,
  hotels,
  newTrip,
  route,
  eligible,
  directions,
  driverProfile,
  type Trip,
} from "../lib/trucking/catalog";
import type { publicJob } from "../lib/trucking/jobs";
import type { Line } from "../lib/dispatch";
import "./trucking.css";
const MapPanel = dynamic(() => import("./truck-map"), {
  ssr: false,
  loading: () => <div className="truckmap pending">Loading route map…</div>,
});
type Job = NonNullable<ReturnType<typeof publicJob>>;
type Data = {
  revision: number;
  active: boolean;
  profile: Trip;
  job: Job | null;
  code: string | null;
  phone: string | null;
  lines: Line[];
};
const stageTitle = {
  queued: "Ready to verify",
  hotel_call: "Calling front desk",
  verified: "Front desk verified",
  unavailable: "Unavailable",
  callback: "Driver callback",
  approved: "Reservation confirmed",
  declined: "Closed without booking",
  failed: "Call incomplete",
};
const nextAction = {
  queued: "Call demo front desk",
  hotel_call: "Get front-desk answer",
  verified: "Call driver back",
  unavailable: "Call driver back",
  callback: "Approve demo reservation",
  approved: "",
  declined: "",
  failed: "",
};
export default function TruckDesk() {
  const [data, setData] = useState<Data | null>(null),
    [profile, edit] = useState(newTrip),
    [busy, waiting] = useState(false),
    [error, report] = useState(""),
    [code, showCode] = useState(""),
    [modal, open] = useState<"profile" | "call" | "map" | null>(null),
    [tab, tabTo] = useState("activity");
  const lock = useRef(false),
    dirty = useRef(false),
    first = useRef(false);
  const j = data?.job,
    p = j?.profile || profile,
    h = hotels[p.hotel],
    path = route(p.origin, p.hotel);
  const closed = !!j && ["approved", "declined", "failed"].includes(j.phase),
    working = !!j || !!data?.active;
  function update(x: Data, force = false) {
    setData(x);
    if (force || !dirty.current || x.active || x.job) edit(x.profile);
    if (x.code) showCode(x.code);
    if (x.active || x.job) open((old) => (old === "call" ? null : old));
  }
  async function act(action: string, extra: Record<string, unknown> = {}) {
    if (lock.current) return false;
    lock.current = true;
    waiting(true);
    report("");
    try {
      const res = await fetch("/api/trucking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profile,
          revision: data?.revision,
          action,
          ...extra,
        }),
      });
      const b = await res.json();
      if (!res.ok) throw Error(b.error || "Could not connect to dispatch.");
      dirty.current = false;
      update(b, true);
      if (action === "new") {
        showCode("");
        tabTo("activity");
      }
      return true;
    } catch (e) {
      report(e instanceof Error ? e.message : "Could not connect to dispatch.");
      return false;
    } finally {
      lock.current = false;
      waiting(false);
    }
  }
  useEffect(() => {
    if (!first.current) {
      first.current = true;
      void act("open");
    }
  }, []);
  useEffect(() => {
    if (!data || (!code && !working) || closed) return;
    let stale = false,
      outstanding = false;
    const timer = setInterval(async () => {
      if (lock.current || outstanding) return;
      outstanding = true;
      try {
        const r = await fetch("/api/trucking", { cache: "no-store" });
        if (r.ok && !stale && !lock.current) update(await r.json());
      } catch {
        if (!stale) report("Reconnecting to dispatch…");
      } finally {
        outstanding = false;
      }
    }, 2200);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [!!data, code, working, closed]);
  useEffect(() => {
    if (!modal) return;
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") open(null);
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [modal]);
  function change(patch: Partial<Trip>) {
    if (working) return;
    dirty.current = true;
    edit({ ...profile, ...patch });
  }
  const match = eligible(p.origin, p.minutes, p.hotel),
    results = hotels.filter((_, i) => eligible(p.origin, p.minutes, i)).length;
  const ready = !!data && !busy,
    canBook = !!j?.parking && j.room && j.quote !== null && j.quote <= p.budget;
  return (
    <div className="td">
      <header className="tdhead">
        <div className="inner">
          <a className="wordmark" href="/">
            <span className="brandmark">
              <Radio size={24} />
            </span>
            Whisper <b>AiML</b>
          </a>
          <span className="branddivision">Fleet dispatch</span>
          <div className="headright">
            <i className={data ? "led" : "led gray"} />
            {data ? "Console online" : "Connecting"}
            <span className="av">AM</span>
          </div>
        </div>
      </header>
      <main className="inner">
        <div className="intro">
          <div>
            <span className="overline">DISPATCH / OVERNIGHT LODGING</span>
            <h1>Driver dispatch</h1>
            <p>
              Find a reachable room and verify overnight parking for the whole
              rig.
            </p>
          </div>
          <div className="topactions">
            <a className="lightbtn" href="/delivery">
              Delivery console <ChevronRight size={15} />
            </a>
            <button
              className="accentbtn"
              disabled={!ready || working || !match}
              onClick={async () => {
                if (await act("pair")) open("call");
              }}
            >
              <Phone size={17} /> Call dispatcher
            </button>
          </div>
        </div>
        {error && (
          <div role="alert" className="warn">
            {error}{" "}
            {!data && <button onClick={() => act("open")}>Reconnect</button>}
          </div>
        )}
        <div className="truckgrid">
          <div className="leftstack">
            <section className="surface">
              <div className="cardhead">
                <div className="headicon">
                  <Navigation size={19} />
                </div>
                <div>
                  <h2>Westbound route</h2>
                  <p>{origins[p.origin].name} → Springfield, OH</p>
                </div>
                <button
                  className="expand"
                  aria-label="Expand route map"
                  onClick={() => open("map")}
                >
                  <Maximize2 size={16} />
                </button>
              </div>
              <div className="mapbox">
                <MapPanel
                  origin={p.origin}
                  index={p.hotel}
                  big={false}
                  onSelect={(i) => change({ hotel: i })}
                />
                <span className="maplabel">
                  <span className="shield">70</span> Ohio · Westbound
                </span>
              </div>
              <div className="mapstats">
                <div>
                  <small>
                    <Truck /> Vehicle
                  </small>
                  <b>
                    Unit 214 <em>· {p.trailer} ft</em>
                  </b>
                </div>
                <div>
                  <small>
                    <Clock /> Drive window
                  </small>
                  <b>{p.minutes} minutes</b>
                </div>
                <div>
                  <small>
                    <Route /> To selected hotel
                  </small>
                  <b>
                    {path.miles} mi <em>· ~{path.minutes} min</em>
                  </b>
                </div>
              </div>
            </section>
            <section className="surface">
              <div className="cardhead">
                <div className="headicon">
                  <Hotel size={19} />
                </div>
                <div>
                  <h2>Hotels along the route</h2>
                  <p>
                    {results} parking matches within {p.minutes} minutes
                  </p>
                </div>
                <button
                  className="expand"
                  aria-label="Edit driver constraints"
                  onClick={() => open("profile")}
                >
                  <SlidersHorizontal size={17} />
                </button>
              </div>
              <div className="hotelrows">
                {hotels.map((hh, i) => (
                  <div
                    key={hh.name}
                    className={"hotelrow " + (i === p.hotel ? "selected" : "")}
                  >
                    <button
                      onClick={() => change({ hotel: i })}
                      aria-pressed={p.hotel === i}
                      disabled={working}
                    >
                      <span className="hotelnum">{i + 1}</span>
                      <span>
                        <strong>{hh.short}</strong>
                        <small>{hh.address} · Springfield</small>
                        <span
                          className={hh.listed ? "parking" : "parking unknown"}
                        >
                          <ParkingSquare size={13} />
                          {hh.parking}
                        </span>
                      </span>
                      <span className="distance">
                        {route(p.origin, i).minutes} min
                        <small>{route(p.origin, i).miles} mi</small>
                      </span>
                    </button>
                    <a
                      href={hh.source}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={"View " + hh.short + " listing"}
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                ))}
              </div>
              <div className="footnote">
                Road distances and estimated drive times. Confirm truck access
                before driving.
              </div>
            </section>
          </div>
          <div className="rightstack">
            <section className="surface drivercard">
              <div className="smallhead">
                <span>
                  <Truck size={16} /> Driver profile
                </span>
                <button disabled={working} onClick={() => open("profile")}>
                  Edit <SlidersHorizontal size={13} />
                </button>
              </div>
              <div className="driver">
                <div className="avatar">AM</div>
                <div>
                  <h2>{driverProfile.name}</h2>
                  <p>Demo driver · Tractor + {p.trailer}′ trailer</p>
                </div>
              </div>
              <div className="driverbottom">
                <span>
                  <MapPin size={14} />
                  {origins[p.origin].name}
                </span>
                <strong>${p.budget} limit</strong>
              </div>
            </section>
            <section className="surface taskcard">
              <div className="cardhead">
                <div className="headicon warm">
                  <Headphones size={19} />
                </div>
                <div>
                  <h2>Overnight room request</h2>
                  <p>
                    {j
                      ? stageTitle[j.phase]
                      : data?.active
                        ? "Driver on the line"
                        : "Ready for driver intake"}
                  </p>
                </div>
              </div>
              <div className="taskbody">
                <div className="tickethead">
                  <span>FRONT DESK</span>
                  <b>Demo inventory</b>
                </div>
                <h3>{h.short}</h3>
                <p>
                  {!match
                    ? "This selection falls outside the parking or time criteria."
                    : j?.room && j.parking
                      ? "One room and space for the complete rig confirmed by the demo desk."
                      : "Room, overnight trailer space and total price require front-desk verification."}
                </p>
                <div className="quote">
                  <span>Tonight’s total</span>
                  <b>{j?.quote != null ? "$" + j.quote : "Awaiting quote"}</b>
                </div>
                {j?.phase === "approved" && (
                  <div className="bookedbox">
                    <CheckCircle2 size={17} /> Demo reservation{" "}
                    {j.id.toUpperCase()}
                    <a
                      href={directions(p.hotel)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Directions ↗
                    </a>
                  </div>
                )}
                {!j && (
                  <button
                    className="simulate"
                    disabled={!ready || !match || data?.active}
                    onClick={() => act("simulate")}
                  >
                    <Play size={14} />
                    Try browser walkthrough
                  </button>
                )}
                {j?.sim && !closed && (
                  <div className="simactions">
                    <button
                      className="simulate"
                      disabled={!ready}
                      onClick={() =>
                        act("advance", {
                          decision: canBook ? "approve" : "decline",
                        })
                      }
                    >
                      {j.phase === "callback" && !canBook
                        ? "Acknowledge result"
                        : nextAction[j.phase]}
                      <ArrowRight size={15} />
                    </button>
                    {j.phase === "callback" && canBook && (
                      <button
                        className="linkbtn"
                        onClick={() => act("advance", { decision: "decline" })}
                      >
                        Decline
                      </button>
                    )}
                  </div>
                )}
                {closed && (
                  <button
                    className="simulate"
                    onClick={() => act("new")}
                    disabled={!ready}
                  >
                    <RotateCcw size={14} />
                    Start another request
                  </button>
                )}
              </div>
              <div className="tabs">
                <button
                  className={tab === "activity" ? "sel" : ""}
                  onClick={() => tabTo("activity")}
                >
                  <ListChecks size={15} />
                  Task history
                </button>
                <button
                  className={tab === "transcript" ? "sel" : ""}
                  onClick={() => tabTo("transcript")}
                >
                  <Radio size={15} />
                  Driver call
                </button>
              </div>
              <div className="activity" aria-live="polite">
                {tab === "activity" ? (
                  j?.events.length ? (
                    j.events.map((e, i) => (
                      <div className="event" key={i}>
                        <i />
                        <div>
                          {e.label}
                          <small>
                            {new Date(e.at).toLocaleTimeString([], {
                              hour: "numeric",
                              minute: "2-digit",
                            })}{" "}
                            · {j.sim ? "Browser simulation" : "Twilio"}
                          </small>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="quiet">
                      The call, front-desk answer and driver decision will
                      appear here.
                    </p>
                  )
                ) : data?.lines.length ? (
                  data.lines.map((l, i) => (
                    <div className="line" key={i}>
                      <b>{l.by === "driver" ? "Driver" : "Dispatcher"}</b>
                      {l.text}
                    </div>
                  ))
                ) : (
                  <p className="quiet">
                    Use Call dispatcher to connect a phone call.
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>
        <footer>
          <span>
            <LocateFixed size={14} /> Ohio I-70 pilot · Sourced hotel listings
          </span>
          <span>Twilio ConversationRelay · Whisper AiML</span>
        </footer>
      </main>
      {modal && (
        <div className="tdshade" onClick={() => open(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === "map"
                ? "Route map"
                : modal === "call"
                  ? "Call dispatcher"
                  : "Driver preferences"
            }
            className={"tdmodal " + (modal === "map" ? "large" : "")}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="x"
              aria-label="Close dialog"
              onClick={() => open(null)}
            >
              <X size={19} />
            </button>
            {modal === "profile" ? (
              <>
                <h2>Driver preferences</h2>
                <p>
                  Set the location and constraints for this westbound search.
                </p>
                <label>
                  Starting location
                  <select
                    value={profile.origin}
                    onChange={(e) => change({ origin: +e.target.value })}
                  >
                    {origins.map((o, i) => (
                      <option key={i} value={i}>
                        {o.name} · {o.detail}
                      </option>
                    ))}
                  </select>
                </label>
                {(
                  [
                    ["minutes", "Remaining drive time (min)", 1, 180],
                    ["trailer", "Trailer length (ft)", 1, 80],
                    ["budget", "Maximum total (USD)", 1, 1000],
                  ] as const
                ).map(([k, l, min, max]) => (
                  <label key={k}>
                    {l}
                    <input
                      type="number"
                      min={min}
                      max={max}
                      value={profile[k]}
                      onChange={(e) => change({ [k]: +e.target.value })}
                    />
                  </label>
                ))}
                <button
                  className="accentbtn"
                  disabled={!ready || working}
                  onClick={async () => {
                    if (await act("configure")) open(null);
                  }}
                >
                  Apply preferences <Check size={16} />
                </button>
                {error && <p role="alert">{error}</p>}
              </>
            ) : modal === "map" ? (
              <>
                <h2>Westbound route · Ohio</h2>
                <MapPanel
                  big
                  origin={p.origin}
                  index={p.hotel}
                  onSelect={(i) => change({ hotel: i })}
                />
              </>
            ) : (
              <>
                <div className="headicon warm">
                  <Phone size={20} />
                </div>
                <h2>Call your dispatcher</h2>
                <p>
                  Enter your one-time code on the keypad. Tell the dispatcher
                  you need a room tonight with parking for your rig.
                </p>
                <a className="phone" href={"tel:" + data?.phone}>
                  {data?.phone === "+13466035383"
                    ? "+1 (346) 603-5383"
                    : data?.phone}
                </a>
                <div className="access">
                  {code.slice(0, 4)} {code.slice(4)}
                </div>
                <p>
                  Code lasts 10 minutes. After you authorize both calls, hang
                  up. The dispatcher will call your incoming number back. Use a
                  US number with caller ID.
                </p>
                <small>
                  Calls reach a controlled demo front desk. Prices and
                  reservations are simulated.
                </small>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
