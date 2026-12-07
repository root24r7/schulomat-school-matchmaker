export type MapPointer = "touch" | "mouse";

/** Touch shows the name first and takes the school on the second tap; mouse and keyboard take it at once. */
export function mapPointAction(pointer: MapPointer, id: string, activeId: string | null): "focus" | "pick" {
  return pointer === "touch" && id !== activeId ? "focus" : "pick";
}
