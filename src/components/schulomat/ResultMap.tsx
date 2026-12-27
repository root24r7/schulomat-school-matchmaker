import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MAP_POINTS, mapPointAction, type MapPointKind, type MapPointer } from "@/lib/schulomat/map-interaction";

export type MapSchool = { id: string; name: string; lat: number; lng: number; kind: MapPointKind };
const HOUSE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/></svg>';

/** Browser-only Leaflet map; load it lazily so server rendering never touches it. */
export default function ResultMap({ home, homeLabel, radiusKm, schools, activeId, onFocus, onPick }: {
  home: { lat: number; lng: number }; homeLabel: string; radiusKm: number;
  schools: MapSchool[]; activeId: string | null;
  /** Show the name only (first tap on touch). */
  onFocus: (id: string) => void;
  /** Take the school into the comparison, or take it out again. */
  onPick: (id: string) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const pointer = useRef<MapPointer>("mouse");
  const handlers = useRef({ onFocus, onPick });
  handlers.current = { onFocus, onPick };

  useEffect(() => {
    const element = node.current;
    if (!element) return;
    // The last input device decides between "tap twice" and "click once"; keyboard counts as mouse.
    const notePointer = (event: PointerEvent) => { pointer.current = event.pointerType === "touch" ? "touch" : "mouse"; };
    const noteKey = () => { pointer.current = "mouse"; };
    element.addEventListener("pointerdown", notePointer, true);
    element.addEventListener("keydown", noteKey, true);
    const created = L.map(element, { scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(created);
    markers.current = L.layerGroup().addTo(created);
    map.current = created;
    return () => {
      element.removeEventListener("pointerdown", notePointer, true);
      element.removeEventListener("keydown", noteKey, true);
      created.remove(); map.current = null; markers.current = null;
    };
  }, []);

  useEffect(() => {
    map.current?.fitBounds(L.latLng(home.lat, home.lng).toBounds(radiusKm * 1000), { padding: [24, 24], maxZoom: 13 });
  }, [home.lat, home.lng, radiusKm]);

  useEffect(() => {
    const group = markers.current;
    if (!group) return;
    group.clearLayers();
    // Leaflet can leave a faded-out name label behind when its point is rebuilt.
    map.current?.getPane("tooltipPane")?.replaceChildren();
    L.circle([home.lat, home.lng], { radius: radiusKm * 1000, className: "map-radius", interactive: false }).addTo(group);
    L.marker([home.lat, home.lng], {
      icon: L.divIcon({ className: "map-home", html: HOUSE, iconSize: [32, 32] }), alt: homeLabel, zIndexOffset: 1000, interactive: false, keyboard: false, // clicks pass through to schools underneath
    }).addTo(group);
    for (const school of schools) {
      const { tone, size } = MAP_POINTS[school.kind];
      const recommended = school.kind === "top" || school.kind === "top-off";
      const active = school.id === activeId;
      L.marker([school.lat, school.lng], {
        icon: L.divIcon({ className: `map-school map-school--${tone}${active ? " is-active" : ""}`, iconSize: [size, size] }),
        alt: school.name, zIndexOffset: active ? 900 : recommended ? 500 : 0,
      })
        // On touch the focused school keeps its name visible, and the label is tappable like the point; the mouse shows names on hover.
        .bindTooltip(school.name, { direction: "top", offset: [0, -size / 2], permanent: active && pointer.current === "touch", interactive: true, className: "map-label" })
        .on("click", () => handlers.current[mapPointAction(pointer.current, school.id, activeId) === "focus" ? "onFocus" : "onPick"](school.id))
        .addTo(group);
    }
  }, [home.lat, home.lng, homeLabel, radiusKm, schools, activeId]);

  return <div ref={node} className="result-map" />;
}
