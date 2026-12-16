export type Slot = {
  id: string;
  time: string;
  day: string;
  hour: number;
  detour: number;
  open: boolean;
};
export const slots: Slot[] = [
  {
    id: "am",
    time: "9:00 AM",
    day: "Tomorrow",
    hour: 9,
    detour: 3,
    open: true,
  },
  {
    id: "full",
    time: "3:00 PM",
    day: "Today",
    hour: 15,
    detour: 4,
    open: false,
  },
  {
    id: "pm",
    time: "4:30 PM",
    day: "Today",
    hour: 16.5,
    detour: 6,
    open: true,
  },
  {
    id: "eve",
    time: "6:00 PM",
    day: "Today",
    hour: 18,
    detour: 12,
    open: true,
  },
];
export type Line = { by: "driver" | "agent"; text: string };
export type Desk = {
  trucking?: import("./trucking/catalog").Trip;
  revision: number;
  booking: string | null;
  offer: string | null;
  selected: boolean;
  lines: Line[];
  tools: string[];
  source: string;
  ms: number | null;
  active: boolean;
};
export const initial = (): Desk => ({
  revision: 0,
  booking: null,
  offer: null,
  selected: false,
  lines: [],
  tools: [],
  source: "Ready",
  ms: null,
  active: false,
});
export const example = [
  "I'm at delivery 4821. The building is locked.",
  "Actually, they can receive it after four today.",
  "Yes, book it.",
  "What's the status of delivery 4821?",
];
export const getSlot = (id: string | null) => slots.find((s) => s.id === id);
export const describe = (s: Slot) => s.day.toLowerCase() + " at " + s.time;
export type Intent = {
  action:
    | "lookupDelivery"
    | "findAvailableSlots"
    | "calculateRouteImpact"
    | "getDeliveryStatus"
    | "clarify"
    | "cancel";
  delivery?: string;
  day?: "Today" | "Tomorrow";
  hour?: number;
  relation?: "after" | "at" | "before";
};
export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/[.,?!’']/g, "")
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine)\b/g, (m) =>
      String(
        "zero one two three four five six seven eight nine"
          .split(" ")
          .indexOf(m),
      ),
    )
    .replace(/\b(\d) (\d) (\d) (\d)\b/g, "$1$2$3$4")
    .trim();
}
export function confirms(s: string) {
  return /^(yes|yeah|yep|correct|confirmed?|please do|book (it|that)|go ahead|do it)( (please|book (it|that)|go ahead|do it|confirm|thats right))?$/.test(
    normalize(s),
  );
}
export function parse(s: string): Intent {
  const t = normalize(s),
    delivery = t.match(/\b\d{4}\b/)?.[0];
  if (
    /\b(no|stop|cancel|nevermind|dont book)\b/.test(t) &&
    !/(after|before|instead|actually)/.test(t)
  )
    return { action: "cancel" };
  if (
    /\b(status|verify|check on|scheduled|booked|when is|what time is)\b/.test(t)
  )
    return { action: "getDeliveryStatus", delivery };
  if (/\b(detour|minutes|route impact|how far)\b/.test(t))
    return { action: "calculateRouteImpact", delivery };
  const time = t.match(
    /\b(\d{1,2})(?::(\d\d)| (thirty|fifteen))?\s*(am|pm)?\b/,
  );
  const day = t.includes("tomorrow")
    ? "Tomorrow"
    : /today|tonight|this afternoon/.test(t)
      ? "Today"
      : undefined;
  if (
    time ||
    day ||
    /slot|later|reschedule|afternoon|morning|alternative/.test(t)
  ) {
    let hour = time
      ? Number(time[1]) +
        Number(time[2] ?? (time[3] === "thirty" ? 30 : time[3] ? 15 : 0)) / 60
      : undefined;
    if (
      hour !== undefined &&
      hour < 12 &&
      (time?.[4] === "pm" || (!time?.[4] && hour < 8))
    )
      hour += 12;
    return {
      action: "findAvailableSlots",
      delivery,
      day:
        day ??
        (t.includes("morning")
          ? "Tomorrow"
          : hour !== undefined || t.includes("afternoon")
            ? "Today"
            : undefined),
      hour,
      relation: t.includes("before")
        ? "before"
        : t.includes("after")
          ? "after"
          : "at",
    };
  }
  return { action: delivery ? "lookupDelivery" : "clarify", delivery };
}
export function lookupDelivery(id: string) {
  return id === "4821";
}
export function findAvailableSlots({ hour, day, relation }: Intent) {
  return slots.filter(
    (s) =>
      s.open &&
      (!day || day === s.day) &&
      (hour == null ||
        (relation === "after"
          ? s.hour > hour
          : relation === "before"
            ? s.hour < hour
            : s.hour === hour)),
  );
}
export function calculateRouteImpact(slot: Slot) {
  return slot.detour;
}
export function getDeliveryStatus(d: Desk) {
  const s = getSlot(d.booking);
  return s
    ? "Delivery 4821 is confirmed for " + describe(s) + "."
    : "Delivery 4821 is waiting for a new delivery time.";
}
export function rescheduleDelivery(d: Desk, slot: Slot) {
  if (!d.selected || d.offer !== slot.id || !slot.open)
    throw Error("No valid offer");
  d.booking = slot.id;
  d.offer = null;
}
export function turn(
  prev: Desk,
  speech: string,
  q: Intent = parse(speech),
  source = "Simulator",
): Desk {
  const d: Desk = {
    ...prev,
    revision: prev.revision + 1,
    tools: [],
    lines: [...prev.lines.slice(-18), { by: "driver", text: speech }],
    source,
    ms: null,
  };
  function say(text: string) {
    d.lines.push({ by: "agent", text });
    return d;
  }
  const old = getSlot(d.offer);
  const id = normalize(speech).match(/\b\d{4}\b/)?.[0] ?? q.delivery;
  if (id && id !== "4821") {
    d.offer = null;
    d.selected = false;
    d.tools.push("lookupDelivery");
    return say(
      "I couldn't find that stop. Please check the four-digit delivery number.",
    );
  }
  if (confirms(speech) && old && d.selected) {
    rescheduleDelivery(d, old);
    d.tools.push("rescheduleDelivery", "getDeliveryStatus");
    return say(
      "Done. " + getDeliveryStatus(d) + " Your route has been updated.",
    );
  }
  d.offer = null;
  if (q.action === "cancel")
    return say("Okay, I’ve left the schedule unchanged.");
  if (id) {
    d.tools.push("lookupDelivery");
    d.selected = lookupDelivery(id);
  }
  if (!d.selected) return say("What's the four-digit delivery number?");
  if (
    q.action === "getDeliveryStatus" ||
    confirms(speech) ||
    (q.action === "lookupDelivery" && d.booking)
  ) {
    d.tools.push("getDeliveryStatus");
    return say(
      getDeliveryStatus(d) + (d.booking ? "" : " Would you like another slot?"),
    );
  }
  if (q.action === "calculateRouteImpact" && old) {
    d.offer = old.id;
    d.tools.push("calculateRouteImpact");
    return say(
      "That's " +
        calculateRouteImpact(old) +
        " extra minutes. Book " +
        describe(old) +
        "?",
    );
  }
  if (q.action === "clarify" || q.action === "calculateRouteImpact")
    return say(
      "Do you want to check the status or look for a different delivery time?",
    );
  d.tools.push("findAvailableSlots");
  const slot = findAvailableSlots(q).find((s) => s.id !== d.booking);
  if (!slot)
    return say(
      "There's no available match for that time. What other time works?",
    );
  d.tools.push("calculateRouteImpact");
  d.offer = slot.id;
  return say(
    "I can do " +
      describe(slot) +
      ". That adds " +
      calculateRouteImpact(slot) +
      " minutes to your route. Should I book it?",
  );
}
