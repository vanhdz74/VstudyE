export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: {
    requestId?: string;
    timestamp: string;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    requestId?: string;
    timestamp: string;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface ServiceHealth {
  service: string;
  status: "healthy" | "degraded" | "unhealthy";
  database?: "connected" | "disconnected";
  timestamp: string;
  version: string;
  details?: Record<string, unknown>;
}
