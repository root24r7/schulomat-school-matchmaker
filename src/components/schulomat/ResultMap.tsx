import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapSchool = { id: string; name: string; lat: number; lng: number; kind: "top" | "extra" | "other" };
const HOUSE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/></svg>';

/** Browser-only Leaflet map; load it lazily so server rendering never touches it. */
export default function ResultMap({ home, homeLabel, radiusKm, schools, activeId, onSelect }: {
  home: { lat: number; lng: number }; homeLabel: string; radiusKm: number;
  schools: MapSchool[]; activeId: string | null; onSelect: (id: string) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    if (!node.current) return;
    const created = L.map(node.current, { scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(created);
    markers.current = L.layerGroup().addTo(created);
    map.current = created;
    return () => { created.remove(); map.current = null; markers.current = null; };
  }, []);

  useEffect(() => {
    map.current?.fitBounds(L.latLng(home.lat, home.lng).toBounds(radiusKm * 2000));
  }, [home.lat, home.lng, radiusKm]);

  useEffect(() => {
    const group = markers.current;
    if (!group) return;
    group.clearLayers();
    L.circle([home.lat, home.lng], { radius: radiusKm * 1000, className: "map-radius", interactive: false }).addTo(group);
    L.marker([home.lat, home.lng], {
      icon: L.divIcon({ className: "map-home", html: HOUSE, iconSize: [32, 32] }), title: homeLabel, alt: homeLabel, zIndexOffset: 1000,
    }).addTo(group);
    for (const school of schools) {
      const size = school.kind === "top" ? 24 : 16;
      L.marker([school.lat, school.lng], {
        icon: L.divIcon({ className: `map-school map-school--${school.kind}${school.id === activeId ? " is-active" : ""}`, iconSize: [size, size] }),
        title: school.name, alt: school.name, zIndexOffset: school.kind === "top" ? 500 : 0,
      }).bindTooltip(school.name).on("click", () => select.current(school.id)).addTo(group);
    }
  }, [home.lat, home.lng, homeLabel, radiusKm, schools, activeId]);

  return <div ref={node} className="result-map" />;
}
