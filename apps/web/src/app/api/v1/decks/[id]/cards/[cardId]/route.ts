import type { NextRequest } from "next/server";
import { proxyToService } from "@/lib/gateway";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; cardId: string }> }
) {
  const { id, cardId } = await context.params;
  return proxyToService(req, "vocabulary", `/api/v1/decks/${id}/cards/${cardId}`);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; cardId: string }> }
) {
  const { id, cardId } = await context.params;
  return proxyToService(req, "vocabulary", `/api/v1/decks/${id}/cards/${cardId}`);
}
