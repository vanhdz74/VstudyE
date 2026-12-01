import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  DEFAULT_TENANT_ID,
  DEFAULT_USER_ID,
  VAHIZTECH_HEADERS,
} from "@studye/contracts";

export const SERVICE_URLS = {
  vocabulary: process.env.VOCAB_SERVICE_URL || "http://localhost:4001",
  quiz: process.env.QUIZ_SERVICE_URL || "http://localhost:4002",
} as const;

export type UpstreamService = keyof typeof SERVICE_URLS;

/**
 * Next.js BFF / API Gateway proxy helper.
 * Forwards requests cleanly to isolated microservices while normalizing VahizTech multi-tenant headers.
 */
export async function proxyToService(
  req: NextRequest,
  service: UpstreamService,
  upstreamPath: string
): Promise<NextResponse> {
  const baseUrl = SERVICE_URLS[service];
  const url = new URL(upstreamPath, baseUrl);
  req.nextUrl.searchParams.forEach((val, key) => {
    url.searchParams.set(key, val);
  });

  const requestId = req.headers.get(VAHIZTECH_HEADERS.REQUEST_ID) || crypto.randomUUID();
  const tenantId =
    req.headers.get(VAHIZTECH_HEADERS.TENANT_ID) ||
    process.env.NEXT_PUBLIC_VAHIZTECH_DEFAULT_TENANT ||
    DEFAULT_TENANT_ID;
  const userId = req.headers.get(VAHIZTECH_HEADERS.USER_ID) || DEFAULT_USER_ID;

  const headers = new Headers();
  headers.set(VAHIZTECH_HEADERS.TENANT_ID, tenantId);
  headers.set(VAHIZTECH_HEADERS.USER_ID, userId);
  headers.set(VAHIZTECH_HEADERS.REQUEST_ID, requestId);

  const contentType = req.headers.get("content-type");
  if (contentType) {
    headers.set("content-type", contentType);
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.text() : undefined;

  try {
    const upstreamRes = await fetch(url.toString(), {
      method: req.method,
      headers,
      body,
      cache: "no-store",
    });

    const text = await upstreamRes.text();
    return new NextResponse(text, {
      status: upstreamRes.status,
      headers: {
        "content-type": upstreamRes.headers.get("content-type") || "application/json",
        [VAHIZTECH_HEADERS.REQUEST_ID]: requestId,
      },
    });
  } catch (err) {
    console.error(`[API Gateway] Failed to reach ${service} at ${url.toString()}:`, err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: `Không thể kết nối tới ${service}-service. Hãy đảm bảo các microservice đang chạy.`,
        },
        meta: { requestId, timestamp: new Date().toISOString() },
      },
      { status: 503 }
    );
  }
}
