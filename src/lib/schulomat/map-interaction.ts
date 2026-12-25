export type MapPointKind = "top" | "top-off" | "extra" | "other";

/** The one colour and size rule of the map: green = in the comparison, grey = outside it; recommendations are larger. */
export const MAP_POINTS: Record<MapPointKind, { tone: "green" | "gray"; size: number }> = {
  top: { tone: "green", size: 16 },
  "top-off": { tone: "gray", size: 20 },
  extra: { tone: "green", size: 10 },
  other: { tone: "gray", size: 14 },
};

export type MapPointer = "touch" | "mouse";

/** Touch shows the name first and takes the school on the second tap; mouse and keyboard take it at once. */
export function mapPointAction(pointer: MapPointer, id: string, activeId: string | null): "focus" | "pick" {
  return pointer === "touch" && id !== activeId ? "focus" : "pick";
}
