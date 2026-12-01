import type { NextRequest } from "next/server";
import { proxyToService } from "@/lib/gateway";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return proxyToService(req, "quiz", `/api/v1/quiz/sessions/${id}`);
}
