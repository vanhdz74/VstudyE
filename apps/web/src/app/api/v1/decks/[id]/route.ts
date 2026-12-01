import type { NextRequest } from "next/server";
import { proxyToService } from "@/lib/gateway";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return proxyToService(req, "vocabulary", `/api/v1/decks/${id}`);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return proxyToService(req, "vocabulary", `/api/v1/decks/${id}`);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return proxyToService(req, "vocabulary", `/api/v1/decks/${id}`);
}
