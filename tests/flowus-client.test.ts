import { describe, expect, it, vi } from "vitest";
import {
  assertFlowUsWriteCapabilities,
  FlowUsClient
} from "../src/shared/flowus/client";

describe("FlowUS V2 客户端", () => {
  it("创建页面时发送 Bearer Token 和幂等键", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(JSON.stringify({ object: "page", id: "page-id" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );
    const client = new FlowUsClient("secret-token", fetcher as typeof fetch);
    await client.createPage({
      title: "测试页面",
      parentPageId: "parent-id",
      idempotencyKey: "job-id"
    });

    const [url, init] = fetcher.mock.calls[0];
    if (!init) {
      throw new Error("客户端未传入 RequestInit");
    }
    expect(url).toBe("https://api.flowus.cn/v2/pages");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer secret-token"
    );
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("job-id");
    expect(JSON.parse(init.body as string)).toEqual({
      parent: { page_id: "parent-id" },
      properties: {
        title: {
          type: "title",
          title: [
            {
              type: "text",
              text: {
                content: "测试页面",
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
              plain_text: "测试页面",
              href: null
            }
          ]
        }
      }
    });
  });

  it("将 403 转换为明确的付费空间与权限提示", async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(
        JSON.stringify({
          object: "error",
          status: 403,
          code: "forbidden",
          message: "forbidden",
          request_id: "request-id"
        }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      )
    );
    const client = new FlowUsClient("secret-token", fetcher as typeof fetch);
    await expect(client.getIdentity()).rejects.toMatchObject({
      status: 403,
      code: "forbidden",
      requestId: "request-id",
      message: "FlowUS 拒绝访问，请确认空间为付费版且集成具有写入权限"
    });
  });

  it("连接测试拒绝缺少页面或 Block 写入能力的 Integration", () => {
    expect(() =>
      assertFlowUsWriteCapabilities({
        id: "bot-id",
        name: "只读 Integration",
        workspaceId: "workspace-id",
        workspaceName: "测试空间",
        capabilities: {
          "pages.write": true,
          "blocks.write": false
        }
      })
    ).toThrow("FlowUS Integration 缺少写入权限: blocks.write");
  });
});
