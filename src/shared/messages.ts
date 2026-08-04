import type {
  ClipDraft,
  FlowUsConfig,
  FlowUsIdentity,
  SaveClipInput,
  SaveClipResult
} from "./model";

export type ExtensionMessage =
  | { type: "EXTRACT_TAB"; tabId: number }
  | { type: "CONTENT_EXTRACT" }
  | { type: "GET_CONFIG" }
  | { type: "SAVE_CONFIG"; config: FlowUsConfig }
  | { type: "TEST_CONNECTION"; config: FlowUsConfig }
  | { type: "SAVE_CLIP"; input: SaveClipInput; imagePermissionDenied: boolean };

export type ExtensionResponse =
  | { ok: true; draft: ClipDraft }
  | { ok: true; config: FlowUsConfig }
  | { ok: true; identity: FlowUsIdentity }
  | { ok: true; result: SaveClipResult }
  | { ok: true }
  | {
      ok: false;
      error: string;
      code?: string;
      requestId?: string;
      partialPageId?: string;
    };
