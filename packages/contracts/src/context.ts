export const VAHIZTECH_HEADERS = {
  TENANT_ID: "x-vahiztech-tenant",
  USER_ID: "x-vahiztech-user-id",
  REQUEST_ID: "x-request-id",
} as const;

export const DEFAULT_TENANT_ID = "vahiztech-default";
export const DEFAULT_USER_ID = "guest-learner";

export interface TenantContext {
  tenantId: string;
  userId: string;
  requestId: string;
}

export type StudyEInboundEvent =
  | { type: "VAHIZTECH_SET_THEME"; payload: { theme: "light" | "dark" | "system" } }
  | { type: "VAHIZTECH_SET_CONTEXT"; payload: { tenantId?: string; userId?: string } };

export type StudyEOutboundEvent =
  | { type: "STUDY_E_READY"; payload: { version: string; route: string } }
  | { type: "STUDY_E_RESIZE"; payload: { height: number } }
  | {
      type: "STUDY_E_QUIZ_COMPLETED";
      payload: {
        sessionId: string;
        deckId: string | null;
        totalItems: number;
        totalRounds: number;
        firstTryAccuracy: number;
      };
    }
  | {
      type: "STUDY_E_FLASHCARD_PROGRESS";
      payload: {
        deckId: string;
        knownCount: number;
        totalCount: number;
      };
    };
