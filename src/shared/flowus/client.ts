import type { FlowUsIdentity } from "../model";
import type {
  FlowUsBlock,
  FlowUsDatabase,
  FlowUsErrorBody,
  FlowUsFileUpload,
  FlowUsPage,
  RichTextInput
} from "./types";

const API_BASE = "https://api.flowus.cn/v2";
const DEFAULT_TIMEOUT_MS = 30_000;
const REQUIRED_WRITE_CAPABILITIES = ["pages.write", "blocks.write"] as const;

export class FlowUsApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly requestId?: string,
    readonly details?: Array<Record<string, unknown>>
  ) {
    super(message);
    this.name = "FlowUsApiError";
  }
}

export class FlowUsClient {
  constructor(
    private readonly token: string,
    private readonly fetcher: typeof fetch = fetch,
    private readonly timeoutMs = DEFAULT_TIMEOUT_MS
  ) {}

  async getIdentity(): Promise<FlowUsIdentity> {
    const body = await this.request<{
      id: string;
      name: string;
      workspace_id: string;
      workspace_name: string;
      capabilities?: Record<string, boolean>;
    }>("/users/me", { method: "GET" });
    return {
      id: body.id,
      name: body.name,
      workspaceId: body.workspace_id,
      workspaceName: body.workspace_name,
      capabilities: body.capabilities ?? {}
    };
  }

  async createPage(input: {
    title: string;
    parentPageId?: string;
    parentDatabaseId?: string;
    titlePropertyName?: string;
    properties?: Record<string, unknown>;
    idempotencyKey: string;
  }): Promise<FlowUsPage> {
    const title = plainRichText(input.title);
    const titlePropertyName = input.titlePropertyName || "title";
    const body: Record<string, unknown> = {
      properties: {
        ...input.properties,
        [titlePropertyName]: {
          type: "title",
          title: [title]
        }
      }
    };
    if (input.parentDatabaseId) {
      body.parent = { database_id: input.parentDatabaseId };
    } else if (input.parentPageId) {
      body.parent = { page_id: input.parentPageId };
    }
    return this.request<FlowUsPage>("/pages", {
      method: "POST",
      headers: {
        "Idempotency-Key": input.idempotencyKey
      },
      body: JSON.stringify(body)
    });
  }

  async getDatabase(databaseId: string): Promise<FlowUsDatabase> {
    return this.request<FlowUsDatabase>(
      `/databases/${encodeURIComponent(databaseId)}`,
      { method: "GET" }
    );
  }

  async appendChildren(pageId: string, children: FlowUsBlock[]): Promise<void> {
    await this.request(`/blocks/${encodeURIComponent(pageId)}/children`, {
      method: "PATCH",
      body: JSON.stringify({ children })
    });
  }

  async createUpload(input: {
    filename: string;
    contentType: string;
    contentLength: number;
    pageId: string;
  }): Promise<FlowUsFileUpload> {
    return this.request<FlowUsFileUpload>("/files/upload-url", {
      method: "POST",
      body: JSON.stringify({
        filename: input.filename,
        content_type: input.contentType,
        content_length: input.contentLength,
        parent: {
          type: "page_id",
          page_id: input.pageId
        }
      })
    });
  }

  async uploadBytes(upload: FlowUsFileUpload, body: Blob): Promise<void> {
    const response = await this.fetchWithTimeout(upload.upload_url, {
      method: upload.method,
      headers: upload.headers,
      body
    });
    if (!response.ok) {
      throw new FlowUsApiError(
        `文件上传失败: HTTP ${response.status}`,
        response.status,
        "file_upload_failed"
      );
    }
  }

  private async request<T>(
    path: string,
    init: RequestInit
  ): Promise<T> {
    const response = await this.fetchWithTimeout(`${API_BASE}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.token}`,
        ...init.headers
      }
    });
    const requestId = response.headers.get("x-request-id") ?? undefined;
    const text = await response.text();
    const body = text ? safeJson(text) : undefined;

    if (!response.ok) {
      const error = (body ?? {}) as FlowUsErrorBody;
      throw new FlowUsApiError(
        userFacingError(response.status, error),
        response.status,
        error.code ?? "unknown_error",
        error.request_id ?? requestId,
        error.details
      );
    }
    return body as T;
  }

  private async fetchWithTimeout(
    input: RequestInfo | URL,
    init: RequestInit
  ): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await this.fetcher.call(
        globalThis,
        input,
        {
          ...init,
          signal: controller.signal
        }
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new FlowUsApiError("请求超时，请检查网络后重试", 0, "timeout");
      }
      throw new FlowUsApiError(
        error instanceof Error ? `网络请求失败: ${error.message}` : "网络请求失败",
        0,
        "network_error"
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function assertFlowUsWriteCapabilities(identity: FlowUsIdentity): void {
  const missing = REQUIRED_WRITE_CAPABILITIES.filter(
    (capability) => identity.capabilities[capability] !== true
  );
  if (missing.length) {
    throw new FlowUsApiError(
      `FlowUS Integration 缺少写入权限: ${missing.join(", ")}`,
      403,
      "insufficient_capabilities"
    );
  }
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function userFacingError(status: number, error: FlowUsErrorBody): string {
  if (status === 401) {
    return "FlowUS Token 无效或已过期";
  }
  if (status === 403) {
    return "FlowUS 拒绝访问，请确认空间为付费版且集成具有写入权限";
  }
  if (status === 404) {
    return "FlowUS 目标页面不存在或当前集成无权访问";
  }
  if (status === 429) {
    return "FlowUS 请求频率过高，请稍后重试";
  }
  return error.message || `FlowUS 请求失败: HTTP ${status}`;
}

export function plainRichText(content: string): RichTextInput {
  return {
    type: "text",
    text: {
      content,
      link: null
    },
    annotations: {
      bold: false,
      italic: false,
      strikethrough: false,
      underline: false,
      code: false,
      color: "default"
    },
    plain_text: content,
    href: null
  };
}
