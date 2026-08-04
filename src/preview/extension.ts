import { getExtensionApi } from "../shared/browser";
import { collectImageUrls, parseMarkdown } from "../shared/markdown";
import type { ExtensionMessage, ExtensionResponse } from "../shared/messages";

export async function sendExtensionMessage(
  message: ExtensionMessage
): Promise<ExtensionResponse> {
  const api = getExtensionApi();
  if (!api) {
    return { ok: false, error: "当前页面不在扩展运行环境中" };
  }
  return (await api.runtime.sendMessage(message)) as ExtensionResponse;
}

export async function requestImagePermissions(
  markdown: string,
  baseUrl: string
): Promise<boolean> {
  const api = getExtensionApi();
  if (!api?.permissions) {
    return false;
  }
  const origins = Array.from(
    new Set(
      collectImageUrls(parseMarkdown(markdown), baseUrl)
        .map(toOriginPattern)
        .filter((origin): origin is string => Boolean(origin))
    )
  );
  if (!origins.length) {
    return true;
  }
  try {
    return await api.permissions.request({ origins });
  } catch {
    return false;
  }
}

function toOriginPattern(value: string): string {
  try {
    const url = new URL(value);
    return `${url.protocol}//${url.host}/*`;
  } catch {
    return "";
  }
}
