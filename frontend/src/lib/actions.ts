export type KabawAction = "add" | "scan" | "weather" | "main" | "note";
export function runAction(action: KabawAction) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("kabaw:action", {detail: action}));
}
