import { NextResponse } from "next/server";
import type { ServiceHealth } from "@studye/contracts";
import { SERVICE_URLS } from "@/lib/gateway";

async function checkUpstream(name: string, url: string): Promise<ServiceHealth> {
  try {
    const res = await fetch(`${url}/health`, { cache: "no-store" });
    const data = (await res.json()) as ServiceHealth;
    return data;
  } catch {
    return {
      service: name,
      status: "unhealthy",
      database: "disconnected",
      timestamp: new Date().toISOString(),
      version: "unknown",
    };
  }
}

export async function GET() {
  const [vocabulary, quiz] = await Promise.all([
    checkUpstream("vocabulary-service", SERVICE_URLS.vocabulary),
    checkUpstream("quiz-service", SERVICE_URLS.quiz),
  ]);

  const allHealthy = vocabulary.status === "healthy" && quiz.status === "healthy";
  return NextResponse.json(
    {
      success: true,
      data: {
        gateway: "healthy",
        services: { vocabulary, quiz },
        timestamp: new Date().toISOString(),
      },
      meta: { timestamp: new Date().toISOString() },
    },
    { status: allHealthy ? 200 : 503 }
  );
}
