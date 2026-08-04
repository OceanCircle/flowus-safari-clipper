import { getExtensionApi } from "../shared/browser";
import {
  assertFlowUsWriteCapabilities,
  FlowUsApiError,
  FlowUsClient
} from "../shared/flowus/client";
import type {
  ExtensionMessage,
  ExtensionResponse
} from "../shared/messages";
import { loadFlowUsConfig, saveFlowUsConfig } from "../shared/storage";
import { PartialSaveError, saveClipToFlowUs } from "./save";

const api = getExtensionApi();

if (api) {
  api.action.onClicked.addListener((tab) => {
    if (typeof tab.id !== "number") {
      return;
    }
    const url = api.runtime.getURL(`preview.html?tabId=${tab.id}`);
    void api.tabs.create({ url });
  });

  api.runtime.onMessage.addListener(
    (
      message: ExtensionMessage,
      _sender,
      sendResponse: (response: ExtensionResponse) => void
    ) => {
      void handleMessage(message)
        .then(sendResponse)
        .catch((error: unknown) => sendResponse(errorResponse(error)));
      return true;
    }
  );
}

async function handleMessage(message: ExtensionMessage): Promise<ExtensionResponse> {
  switch (message.type) {
    case "EXTRACT_TAB":
      return extractTab(message.tabId);
    case "GET_CONFIG":
      return { ok: true, config: await loadFlowUsConfig() };
    case "SAVE_CONFIG":
      await saveFlowUsConfig(message.config);
      return { ok: true };
    case "TEST_CONNECTION": {
      const client = new FlowUsClient(message.config.token.trim());
      const identity = await client.getIdentity();
      assertFlowUsWriteCapabilities(identity);
      return { ok: true, identity };
    }
    case "SAVE_CLIP": {
      const config = await loadFlowUsConfig();
      const result = await saveClipToFlowUs(
        message.input,
        config,
        message.imagePermissionDenied
      );
      if (config.openAfterSave && result.pageUrl && api) {
        await api.tabs.create({ url: result.pageUrl });
      }
      return { ok: true, result };
    }
    default:
      return { ok: false, error: "不支持的扩展消息" };
  }
}

async function extractTab(tabId: number): Promise<ExtensionResponse> {
  if (!api) {
    return { ok: false, error: "扩展运行环境不可用" };
  }
  try {
    await api.scripting.executeScript({
      target: { tabId },
      files: ["assets/content-script.js"]
    });
    return (await api.tabs.sendMessage(tabId, {
      type: "CONTENT_EXTRACT"
    } satisfies ExtensionMessage)) as ExtensionResponse;
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `无法读取当前页面: ${error.message}`
          : "无法读取当前页面"
    };
  }
}

function errorResponse(error: unknown): ExtensionResponse {
  if (error instanceof PartialSaveError) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
      requestId: error.requestId,
      partialPageId: error.pageId
    };
  }
  if (error instanceof FlowUsApiError) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
      requestId: error.requestId
    };
  }
  return {
    ok: false,
    error: error instanceof Error ? error.message : "操作失败"
  };
}
