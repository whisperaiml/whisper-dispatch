import routes from "./routes.json";
export const origins = [
  {
    name: "I-70 exit 79",
    detail: "US 42 · West Jefferson",
    lat: 39.958239,
    lng: -83.372392,
  },
  {
    name: "West Jefferson",
    detail: "US 40 · downtown",
    lat: 39.944719,
    lng: -83.271702,
  },
  {
    name: "London",
    detail: "Main Street · downtown",
    lat: 39.886268,
    lng: -83.448584,
  },
];
export const hotels = [
  {
    name: "Quality Inn & Conference Center",
    short: "Quality Inn",
    address: "383 E Leffel Ln",
    lat: 39.894425,
    lng: -83.806156,
    parking: "Truck parking listed",
    listed: true,
    source:
      "https://www.choicehotels.com/ohio/springfield/quality-inn-hotels/oh396",
  },
  {
    name: "Red Roof Inn Springfield",
    short: "Red Roof Inn",
    address: "155 W Leffel Ln",
    lat: 39.894923,
    lng: -83.814782,
    parking: "Limited bus/truck parking",
    listed: true,
    source: "https://www.redroof.com/property/oh/springfield/rri607",
  },
  {
    name: "Baymont by Wyndham Springfield",
    short: "Baymont",
    address: "319 E Leffel Ln",
    lat: 39.894446,
    lng: -83.80654,
    parking: "Trailer access unverified",
    listed: false,
    source:
      "https://www.wyndhamhotels.com/baymont/springfield-ohio/baymont-by-wyndham-springfield-oh",
  },
];
type Path = { minutes: number; miles: number; line: number[][] };
export function route(origin: number, hotel: number): Path {
  return (routes as Record<string, Path>)[origin + "-" + hotel];
}
export function eligible(origin: number, minutes: number, hotel: number) {
  return !!hotels[hotel]?.listed && route(origin, hotel).minutes <= minutes;
}
export function directions(hotel: number) {
  return (
    "https://www.google.com/maps/dir/?api=1&destination=" +
    encodeURIComponent(hotels[hotel].address + ", Springfield, OH") +
    "&travelmode=driving"
  );
}
export const driverProfile = {
  unit: "Unit 214",
  name: "Alex Morgan",
  trailer: 53,
  minutes: 45,
  budget: 125,
};
export type Trip = {
  origin: number;
  minutes: number;
  trailer: number;
  budget: number;
  hotel: number;
  phase: "intake" | "consent" | "working" | "cancelled";
  asked: boolean;
};
export const newTrip = (): Trip => ({
  origin: 0,
  minutes: 45,
  trailer: 53,
  budget: 125,
  hotel: 0,
  phase: "intake",
  asked: false,
});
export function profileValid(t: Trip) {
  return (
    Number.isInteger(t.origin) &&
    !!origins[t.origin] &&
    Number.isInteger(t.hotel) &&
    !!hotels[t.hotel] &&
    Number.isInteger(t.minutes) &&
    t.minutes >= 1 &&
    t.minutes <= 180 &&
    Number.isInteger(t.trailer) &&
    t.trailer > 0 &&
    t.trailer <= 80 &&
    Number.isInteger(t.budget) &&
    t.budget >= 1 &&
    t.budget <= 1000
  );
}
