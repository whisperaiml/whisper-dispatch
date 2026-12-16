"use client";
import { useEffect, useState, useRef } from "react";
import {
  Phone,
  RotateCcw,
  Package,
  MapPin,
  ArrowUp,
  Clock3,
  Check,
  Radio,
  Play,
  Volume2,
  VolumeX,
  X,
  Route,
  Headphones,
  ChevronRight,
  Terminal,
  Truck,
  Mic,
} from "lucide-react";
import { type Desk, initial, slots, example, getSlot } from "../../lib/dispatch";
import RouteMap from "../map";
function Wave({ small = false, live = false }) {
  return (
    <div
      aria-hidden
      className={"wave " + (small ? "small " : "") + (live ? "live" : "")}
    >
      {Array.from({ length: small ? 7 : 55 }, (_, i) => (
        <i
          key={i}
          style={{
            height: small
              ? [9, 17, 24, 32, 21, 15, 8][i]
              : 5 + Math.abs(Math.sin(i * 2.19) * Math.cos(i * 0.21)) * 44,
            animationDelay: (i % 9) * -0.17 + "s",
          }}
        />
      ))}
    </div>
  );
}
export default function Dashboard() {
  const [desk, set] = useState<Desk>(initial),
    [code, setCode] = useState(""),
    [phone, setPhone] = useState(""),
    [modal, toggle] = useState(false),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [speech, type] = useState(""),
    [sound, audio] = useState(false),
    [ready, start] = useState(false),
    [listen, hearing] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const current = getSlot(desk.booking),
    offer = getSlot(desk.offer),
    live = desk.active;
  const demo =
    desk.lines.length === 0
      ? 0
      : desk.offer === "am"
        ? 1
        : offer
          ? 2
          : current
            ? 3
            : 0;
  const update = (body: { data: Desk; phone: string }) => {
    set((old) => (old.revision > body.data.revision ? old : body.data));
    setPhone(body.phone || "");
    start(true);
    error("");
    if (body.data.active) toggle(false);
  };
  async function post(action: string, text?: string) {
    if (busy) return;
    wait(true);
    error("");
    try {
      const res = await fetch("/api/desk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, revision: desk.revision, speech: text }),
      });
      if (res.status === 409) {
        error("The route changed. Refresh to see the latest stop.");
        return;
      }
      if (!res.ok) throw Error();
      const result = await res.json();
      if (action === "pair") {
        setCode(result.code || "");
        return;
      }
      update(result);
      if (action === "reset") {
        setCode("");
        window.speechSynthesis?.cancel();
      }
      if (action === "turn") {
        type("");
        if (sound && window.speechSynthesis) {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(
            new SpeechSynthesisUtterance(result.data.lines.at(-1).text),
          );
        }
      }
    } catch {
      error("Connection lost. Reload to reconnect.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void post("open");
    return () => window.speechSynthesis?.cancel();
  }, []);
  useEffect(() => {
    if (!ready || !phone || (!modal && !live && !code)) return;
    let canceled = false;
    const id = setInterval(async () => {
      try {
        const r = await fetch("/api/desk", { cache: "no-store" });
        if (!r.ok) throw Error();
        const b = await r.json();
        if (!canceled) update(b);
      } catch {
        if (!canceled) error("Reconnecting to dispatch…");
      }
    }, 1200);
    return () => {
      canceled = true;
      clearInterval(id);
    };
  }, [modal, ready, live, phone, code]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [desk.lines.length, desk.revision]);
  function mic() {
    const Rec =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!Rec) {
      error(
        "Browser dictation unavailable. Type your message or use the phone.",
      );
      return;
    }
    window.speechSynthesis?.cancel();
    const rec = new Rec();
    rec.lang = "en-US";
    rec.onresult = (e: any) => type(e.results[0][0].transcript);
    rec.onerror = () =>
      error("Couldn’t hear you. Check microphone access or type your message.");
    rec.onend = () => hearing(false);
    rec.start();
    hearing(true);
  }
  return (
    <>
      <header>
        <nav>
          <div className="brand">
            <Wave small />
            Whisper <em>AiML</em>
          </div>
          <span className="divider" />{" "}
          <span className="navtitle">Voice Dispatcher</span>
          <span className="spacer" />
          <span className="status">
            <b className={ready && !err ? "dot" : ""} />
            {ready && !err ? "Connected" : "Connecting"}
          </span>
        </nav>
      </header>
      <main>
        <div className="heading">
          <div>
            <div className="eyebrow">DOVER · ROUTE 07</div>
            <h1>Dispatch console</h1>
          </div>
          <div className="buttons">
            <button
              className="reset"
              disabled={live || busy || !ready}
              onClick={() => post("reset")}
            >
              <RotateCcw size={16} />
              Reset demo
            </button>
            <button
              className="primary"
              disabled={!ready || busy || live}
              onClick={() => {
                toggle(true);
                if (phone) post("pair");
              }}
            >
              <Phone size={17} />
              {live ? "On a call" : "Call dispatcher"}
            </button>
          </div>
        </div>
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}
        <div className="gridbox">
          <section className="panel stop">
            <div className="row top">
              <span className="icon">
                <Package size={21} />
              </span>
              <div>
                <h2>Delivery #4821</h2>
                <p>Stop 04 of 09</p>
              </div>
              <span className="spacer" />
              <span className={"badge " + (current ? "good" : "")}>
                {current ? <Check size={14} /> : <Clock3 size={14} />}
                {current ? "Rescheduled" : "Needs attention"}
              </span>
            </div>
            <RouteMap booked={!!current} />
            <div className="details">
              <div className="row">
                <MapPin size={18} />
                <div>
                  <label>Destination</label>
                  <strong>116 W Loockerman St</strong>
                </div>
              </div>
              <div className="row">
                <Clock3 size={18} />
                <div>
                  <label>Delivery window</label>
                  <strong>
                    {current
                      ? current.day + ", " + current.time
                      : "Today, 2:00 PM"}
                  </strong>
                </div>
              </div>
            </div>
            <div className="windows">
              <div className="row">
                <h3>Delivery options</h3>
                <span className="spacer" />
                <span className="minor">Eastern time</span>
              </div>
              <div className="slots">
                {slots
                  .filter((s) => s.open)
                  .map((s) => (
                    <div
                      key={s.id}
                      className={
                        s === offer ? "offered" : s === current ? "booked" : ""
                      }
                    >
                      <label>
                        {s === current
                          ? "Confirmed"
                          : s === offer
                            ? "Proposed"
                            : s.day}
                      </label>
                      <b>{s.time}</b>
                      <span>
                        <Route size={13} /> +{s.detour} min
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </section>
          <section className="panel call">
            <div className="row top">
              <span className="icon">
                <Headphones size={20} />
              </span>
              <div>
                <h2>Call activity</h2>
                <p>
                  {live
                    ? "Twilio ConversationRelay"
                    : desk.source === "Simulator"
                      ? "Browser simulator"
                      : desk.lines.length
                        ? "Call ended"
                        : "Waiting for a call"}
                </p>
              </div>
              <span className="spacer" />
              <button
                className="sound"
                disabled={live}
                aria-label="Toggle simulated speech"
                title="Toggle simulated speech"
                onClick={() => {
                  if (sound) window.speechSynthesis?.cancel();
                  audio(!sound);
                }}
              >
                {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
              </button>
            </div>
            <div ref={log} className="log" aria-live="polite">
              {!desk.lines.length ? (
                <div className="empty">
                  <Wave live={live || listen} />
                  <h2>{live ? "Listening…" : "Try a delivery call"}</h2>
                  <p>
                    {live
                      ? "Tell the dispatcher about stop 4821."
                      : "Call the dispatcher or step through a simulated conversation about a locked building."}
                  </p>
                  {!live && (
                    <button
                      className="dark"
                      disabled={!ready || busy}
                      onClick={() => post("turn", example[0])}
                    >
                      <Play fill="currentColor" size={14} />
                      Start simulation
                    </button>
                  )}
                </div>
              ) : (
                desk.lines.map((l, i) => (
                  <div key={i} className={l.by}>
                    <label>
                      {l.by === "driver" ? "Driver" : "Whisper AiML"}
                    </label>
                    <span>{l.text}</span>
                  </div>
                ))
              )}
            </div>
            {desk.lines.length > 0 && !live && (
              <button
                className="suggestion"
                disabled={busy}
                onClick={() => post("turn", example[demo])}
              >
                <ChevronRight size={16} />
                {example[demo]}
              </button>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (speech.trim()) post("turn", speech);
              }}
            >
              <button
                type="button"
                disabled={live || listen || busy}
                onClick={mic}
                aria-label="Dictate message"
              >
                <Mic color={listen ? "#ea5426" : undefined} size={18} />
              </button>
              <input
                disabled={live || busy || listen}
                maxLength={400}
                aria-label="Driver message"
                placeholder={
                  live
                    ? "Phone call in progress"
                    : listen
                      ? "Listening…"
                      : "Type a driver message…"
                }
                value={speech}
                onChange={(e) => type(e.target.value)}
              />
              <button
                className="send"
                aria-label="Send"
                disabled={busy || !ready || live || !speech.trim()}
              >
                <ArrowUp size={18} />
              </button>
            </form>
            <div className="telemetry">
              <div className="row">
                <Terminal size={16} />
                <h3>Dispatcher tools</h3>
                <span className="spacer" />
                <span className="minor">
                  {live
                    ? desk.source
                    : desk.source === "Simulator"
                      ? "Simulator"
                      : ""}
                  {live && desk.ms !== null
                    ? " · " + desk.ms + " ms inference"
                    : ""}
                </span>
              </div>
              <div className="tools">
                {desk.tools.length ? (
                  desk.tools.map((t) => (
                    <span key={t}>
                      <Check size={13} />
                      {t}
                    </span>
                  ))
                ) : (
                  <p>Tool calls will appear here.</p>
                )}
              </div>
            </div>
          </section>
        </div>
        <footer>
          <span>
            <Truck size={15} /> Fictional route · No real deliveries
          </span>
          <span>
            <Radio size={15} /> Powered by Twilio ConversationRelay
          </span>
        </footer>
      </main>
      {modal && (
        <div className="shade" onClick={() => toggle(false)}>
          <div
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-label="Call dispatcher"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              aria-label="Close"
              onClick={() => toggle(false)}
            >
              <X size={19} />
            </button>
            <Wave small />
            <h2>Call the AI dispatcher</h2>
            {phone ? (
              <>
                <p>
                  Dial this number, then enter the code on your keypad. Keep
                  this page open to follow the call.
                </p>
                <a href={"tel:" + phone}>
                  {phone.replace(/\+1(\d{3})(\d{3})(\d+)/, "+1 ($1) $2-$3")}
                </a>
                <div className="pair">
                  {code
                    ? code.slice(0, 4) + " " + code.slice(4)
                    : "Getting code…"}
                </div>
                <p>One call · Code expires in 10 minutes</p>
                <p>
                  Try saying “I’m at delivery 4821 and the building is locked.”
                  Use fictional details only. Session data expires after 24
                  hours.
                </p>
              </>
            ) : (
              <p>
                Phone service isn't configured. You can still try the browser
                simulation.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
