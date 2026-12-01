import type { StudyEInboundEvent, StudyEOutboundEvent } from "@studye/contracts";
import { setClientTenantContext } from "./api-client";

export function emitToVahizTech(event: StudyEOutboundEvent): void {
  if (typeof window === "undefined" || window.parent === window) return;
  try {
    window.parent.postMessage(event, "*");
  } catch {
    // Ignore postMessage errors when standalone
  }
}

export function subscribeVahizTechEvents(handlers: {
  onThemeChange?: (theme: "light" | "dark" | "system") => void;
  onContextChange?: (ctx: { tenantId?: string; userId?: string }) => void;
}): () => void {
  if (typeof window === "undefined") return () => {};

  const listener = (event: MessageEvent<StudyEInboundEvent>) => {
    const data = event.data;
    if (!data || typeof data !== "object" || !("type" in data)) return;

    if (data.type === "VAHIZTECH_SET_THEME" && data.payload?.theme) {
      handlers.onThemeChange?.(data.payload.theme);
    }

    if (data.type === "VAHIZTECH_SET_CONTEXT" && data.payload) {
      setClientTenantContext(data.payload);
      handlers.onContextChange?.(data.payload);
    }
  };

  window.addEventListener("message", listener);
  return () => window.removeEventListener("message", listener);
}
