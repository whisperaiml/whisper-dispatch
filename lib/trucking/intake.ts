import { eligible, hotels, origins, route, type Trip } from "./catalog";
import { confirms, type Desk } from "../dispatch";
export const consentQuestion =
  "Shall I call the demo front desk, then call this number back with the result?";
function spokenNumbers(s: string) {
  return s
    .toLowerCase()
    .replace(/fifty[ -]three/g, "53")
    .replace(/forty[ -]five/g, "45")
    .replace(/thirty/g, "30")
    .replace(/forty/g, "40")
    .replace(/sixty/g, "60")
    .replace(/seventy[ -]nine/g, "79");
}
export function hotelTurn(prev: Desk, speech: string, question?: string): Desk {
  const t = { ...prev.trucking! };
  const q = spokenNumbers(speech);
  const lines = prev.lines.slice(-16);
  lines.push({ by: "driver", text: speech });
  let answer: string,
    tools: string[] = [];
  const minutes = q.match(/\b(\d{1,3})\s*(?:more\s+)?min/),
    trailer = q.match(/\b(\d{1,2})[ -]?(?:foot|feet|ft)\b/),
    budget = q.match(/(?:under|budget(?: is| of)?|up to)\s*\$?(\d{2,3})/);
  const origin = /exit\s*79|us\s*42/.test(q)
    ? 0
    : /west jefferson/.test(q)
      ? 1
      : /\blondon\b/.test(q)
        ? 2
        : undefined;
  const chosen = /red roof/i.test(q)
    ? 1
    : /quality inn/i.test(q)
      ? 0
      : /baymont/i.test(q)
        ? 2
        : undefined;
  const ask = () => {
    t.asked = true;
    t.phase = "intake";
    return (
      "I have " +
      origins[t.origin].name +
      ", Ohio, heading west, a " +
      t.trailer +
      " foot trailer, " +
      t.minutes +
      " minutes remaining and a " +
      t.budget +
      " dollar budget. Is that right?"
    );
  };
  const changed = !!(
    minutes ||
    trailer ||
    budget ||
    origin !== undefined ||
    chosen !== undefined
  );
  const asking =
    /^(how|which|what|can you tell|do they|does it|is there|is it|are there|tell me|compare|any other)/i.test(
      q.trim(),
    );
  const rigSpace =
    /\b(?:space|room) for (?:my |the |our )?(?:whole |full )?(?:rig|truck|semi|trailer)\b|\bfit (?:my |the |our )?(?:rig|truck|semi|trailer)\b/.test(
      q,
    );
  const topic = rigSpace ? "parking" : question;
  if (
    asking &&
    !changed &&
    t.phase !== "working" &&
    (["time", "parking", "price", "options"].includes(topic || "") ||
      /time|far|long|park|cost|price|other|hotel options/.test(q))
  ) {
    const dist = route(t.origin, t.hotel);
    const answer =
      topic === "time" || /far|long|drive time/.test(q)
        ? hotels[t.hotel].short +
          " is about " +
          dist.minutes +
          " minutes and " +
          dist.miles +
          " miles away."
        : topic === "options" || /other|compare/.test(q)
          ? hotels
              .filter((_, i) => eligible(t.origin, t.minutes, i))
              .map((h) => h.short)
              .join(" and ") + " list truck parking in your window."
          : topic === "price" || /cost|price/.test(q)
            ? "The total needs a front-desk quote. Your budget is " +
              t.budget +
              " dollars."
            : hotels[t.hotel].parking +
              ". I need front-desk confirmation for tonight.";
    lines.push({
      by: "agent",
      text: answer + " " + (t.phase === "consent" ? consentQuestion : ask()),
    });
    return {
      ...prev,
      trucking: t,
      lines,
      tools: ["searchRouteHotels"],
      revision: prev.revision + 1,
    };
  }
  if (t.phase === "working")
    answer =
      "Your verification is already in progress. You can hang up now. I'll call back with the result.";
  else if (/\b(stop|cancel|never mind|no thanks)\b/.test(q)) {
    t.phase = "cancelled";
    answer = "I cancelled this request. No room has been reserved.";
  } else if (/eastbound|heading east|northbound|southbound/.test(q)) {
    t.phase = "intake";
    t.asked = false;
    answer =
      "This pilot searches west toward Springfield, Ohio. Which supported westbound starting point do you want to use?";
  } else if (
    (minutes && (+minutes[1] < 1 || +minutes[1] > 180)) ||
    (trailer && (+trailer[1] < 1 || +trailer[1] > 80))
  ) {
    answer =
      "Please give me a travel window of one to 180 minutes and your trailer length in feet.";
    t.phase = "intake";
    t.asked = false;
  } else if (
    t.phase === "consent" &&
    !changed &&
    (confirms(q) ||
      /^(?:yes[, ]+)?(?:please )?call (?:them|the (?:demo )?(?:hotel|front desk))(?: and call me back)?[.!]?$/i.test(
        q,
      ))
  ) {
    t.phase = "working";
    tools = ["callDemoFrontDesk"];
    answer =
      "I'll check the room, full tractor-trailer space, and total price. You can hang up. I'll call this number back.";
  } else {
    if (minutes) t.minutes = +minutes[1];
    if (trailer) t.trailer = +trailer[1];
    if (budget) t.budget = +budget[1];
    if (origin !== undefined) t.origin = origin;
    if (chosen !== undefined) t.hotel = chosen;
    if (t.phase === "consent" && !changed) {
      answer = "I need your permission for both calls. " + consentQuestion;
    } else if (
      t.asked &&
      (confirms(q) || changed) &&
      eligible(t.origin, t.minutes, t.hotel)
    ) {
      t.phase = "consent";
      tools = ["searchRouteHotels", "filterTruckParking"];
      answer =
        hotels[t.hotel].short +
        " advertises truck parking within your travel window. Tonight's room and space still need verification. " +
        consentQuestion;
    } else if (t.asked && (confirms(q) || changed)) {
      t.phase = "intake";
      answer =
        "I can't find a listed truck-parking option matching that selection and time. Try a different property or travel window.";
    } else answer = ask();
  }
  lines.push({ by: "agent", text: answer });
  return {
    ...prev,
    revision: prev.revision + 1,
    trucking: t,
    lines,
    tools,
    source: "Trucking dispatch",
  };
}
