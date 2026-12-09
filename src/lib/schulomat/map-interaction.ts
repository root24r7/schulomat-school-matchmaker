export type MapPointKind = "top" | "top-off" | "extra" | "other";

/** The one colour and size rule of the map: green = in the comparison, white = deselected recommendation, red = not in the comparison; recommendations are larger. */
export const MAP_POINTS: Record<MapPointKind, { tone: "green" | "white" | "red"; size: number }> = {
  top: { tone: "green", size: 16 },
  "top-off": { tone: "white", size: 16 },
  extra: { tone: "green", size: 10 },
  other: { tone: "red", size: 10 },
};

export type MapPointer = "touch" | "mouse";

/** Touch shows the name first and takes the school on the second tap; mouse and keyboard take it at once. */
export function mapPointAction(pointer: MapPointer, id: string, activeId: string | null): "focus" | "pick" {
  return pointer === "touch" && id !== activeId ? "focus" : "pick";
}
