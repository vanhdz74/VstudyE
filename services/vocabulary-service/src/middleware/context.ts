import crypto from "node:crypto";
import type { Context } from "hono";
import {
  DEFAULT_TENANT_ID,
  DEFAULT_USER_ID,
  VAHIZTECH_HEADERS,
  type TenantContext,
} from "@studye/contracts";

export function extractTenantContext(c: Context): TenantContext {
  return {
    tenantId: c.req.header(VAHIZTECH_HEADERS.TENANT_ID) || DEFAULT_TENANT_ID,
    userId: c.req.header(VAHIZTECH_HEADERS.USER_ID) || DEFAULT_USER_ID,
    requestId: c.req.header(VAHIZTECH_HEADERS.REQUEST_ID) || crypto.randomUUID(),
  };
}
