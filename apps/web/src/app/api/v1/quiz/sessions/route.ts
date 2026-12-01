import type { NextRequest } from "next/server";
import { proxyToService } from "@/lib/gateway";

export async function GET(req: NextRequest) {
  return proxyToService(req, "quiz", "/api/v1/quiz/sessions");
}

export async function POST(req: NextRequest) {
  return proxyToService(req, "quiz", "/api/v1/quiz/sessions");
}
