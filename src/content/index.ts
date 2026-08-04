import { getExtensionApi } from "../shared/browser";
import type { ExtensionMessage } from "../shared/messages";
import { extractCurrentPage } from "./extract";

const marker = "__flowUsClipperContentReady__";
const scope = globalThis as typeof globalThis & Record<string, unknown>;
const api = getExtensionApi();

if (api && !scope[marker]) {
  scope[marker] = true;
  api.runtime.onMessage.addListener(
    (
      message: ExtensionMessage,
      _sender,
      sendResponse: (response: unknown) => void
    ) => {
      if (message.type !== "CONTENT_EXTRACT") {
        return false;
      }
      void extractCurrentPage()
        .then((draft) => sendResponse({ ok: true, draft }))
        .catch((error: unknown) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : "网页提取失败"
          })
        );
      return true;
    }
  );
}
