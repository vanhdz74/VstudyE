import type { NextRequest } from "next/server";
import { proxyToService } from "@/lib/gateway";

export async function GET(req: NextRequest) {
  return proxyToService(req, "vocabulary", "/api/v1/decks");
}

export async function POST(req: NextRequest) {
  return proxyToService(req, "vocabulary", "/api/v1/decks");
}
