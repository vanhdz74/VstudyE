"use client";

import * as React from "react";
import { emitToVahizTech } from "@/lib/vahiztech-bridge";
import { setClientTenantContext } from "@/lib/api-client";

interface EmbedShellProps {
  route: string;
  children: React.ReactNode;
}

/**
 * Chromeless shell designed for embedding StudyE inside VahizTech via iframe or micro-frontend.
 * Synchronizes tenant/user context from query params and notifies host height changes.
 */
export function EmbedShell({ route, children }: EmbedShellProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tenantId = params.get("tenant") || undefined;
    const userId = params.get("userId") || undefined;
    if (tenantId || userId) {
      setClientTenantContext({ tenantId, userId });
    }

    emitToVahizTech({
      type: "STUDY_E_READY",
      payload: { version: "1.0.0", route },
    });

    if (!containerRef.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const height = Math.ceil(entries[0]?.contentRect.height ?? 0);
      if (height > 0) {
        emitToVahizTech({ type: "STUDY_E_RESIZE", payload: { height } });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [route]);

  return (
    <div ref={containerRef} className="min-h-screen w-full bg-background p-4 sm:p-6">
      <div className="mx-auto max-w-4xl">{children}</div>
    </div>
  );
}
