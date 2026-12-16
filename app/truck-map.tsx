"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { hotels, origins, route } from "../lib/trucking/catalog";
export default function TruckMap({
  origin,
  index,
  big,
  onSelect,
}: {
  origin: number;
  index: number;
  big: boolean;
  onSelect: (i: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null),
    select = useRef(onSelect);
  select.current = onSelect;
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, {
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: true,
      maxZoom: 18,
    });
    const tiles = L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        maxZoom: 19,
      },
    ).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    const line = route(origin, index).line as L.LatLngTuple[];
    L.polyline(line, { color: "#fff", weight: 9 }).addTo(map);
    L.polyline(line, { color: "#187367", weight: 5 }).addTo(map);
    const marker = (className: string, html: string) =>
      L.divIcon({
        className: "waypoint " + className,
        html,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });
    L.marker([origins[origin].lat, origins[origin].lng], {
      icon: marker("unit", "<span>➤</span>"),
    })
      .addTo(map)
      .bindTooltip("Unit 214", {
        permanent: true,
        direction: "right",
        offset: [15, -2],
      });
    for (const i of [2, 1, 0].sort((a, b) =>
      a === index ? 1 : b === index ? -1 : 0,
    )) {
      const h = hotels[i];
      L.marker([h.lat, h.lng], {
        icon: marker(i === index ? "chosen" : "other", String(i + 1)),
        title: h.name,
      })
        .addTo(map)
        .on("click", () => select.current(i))
        .bindTooltip(h.short);
    }
    map.fitBounds(L.latLngBounds(line), {
      paddingTopLeft: [32, 52],
      paddingBottomRight: [55, 38],
      maxZoom: 12,
    });
    tiles.on("tileerror", () => {
      if (el.current) el.current.dataset.tileError = "true";
    });
    return () => {
      map.remove();
    };
  }, [origin, index, big]);
  return (
    <div
      className="truckmap"
      ref={el}
      aria-label="Interactive Ohio route map with hotel stops"
    />
  );
}
