import { describe, expect, it, vi } from "vitest";
import { chunkBlocks, saveClipToFlowUs } from "../src/background/save";
import type { FlowUsBlock } from "../src/shared/flowus/types";
import type { FlowUsConfig, SaveClipInput } from "../src/shared/model";

const config: FlowUsConfig = {
  token: "secret-token",
  parentPageId: "parent-id",
  copyImages: true,
  openAfterSave: false
};

const input: SaveClipInput = {
  saveJobId: "save-job-id",
  draftId: "draft-id",
  title: "测试剪藏",
  markdown: "## 正文\n\n![封面](https://example.com/cover.png)",
  source: {
    url: "https://example.com/article",
    canonicalUrl: "https://example.com/article",
    title: "测试剪藏",
    siteName: "示例站点",
    author: "测试作者",
    publishedAt: "2026-07-30",
    language: "zh-CN",
    excerpt: ""
  },
  copyImages: true
};

describe("FlowUS 保存编排", () => {
  it("创建页面、上传图片并追加内部图片 Block", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const receivers: unknown[] = [];
    const fetcher = vi.fn(async function (
      this: unknown,
      target: RequestInfo | URL,
      init?: RequestInit
    ) {
      receivers.push(this);
      const url = String(target);
      calls.push({ url, init });
      if (url.endsWith("/v2/pages")) {
        return jsonResponse({ object: "page", id: "page-id", url: "https://flowus.cn/page" });
      }
      if (url === "https://example.com/cover.png") {
        return new Response(new Blob(["image-bytes"], { type: "image/png" }), { status: 200 });
      }
      if (url.endsWith("/v2/files/upload-url")) {
        return jsonResponse({
          object: "file_upload",
          id: "upload-id",
          upload_url: "https://upload.example.com/file",
          oss_name: "oss/cover.png",
          file_url: "https://cdn.example.com/cover.png",
          size: 11,
          expiry_time: "2026-07-30T12:00:00Z",
          method: "PUT",
          headers: { "Content-Type": "image/png" }
        });
      }
      if (url === "https://upload.example.com/file") {
        return new Response(null, { status: 200 });
      }
      if (url.includes("/blocks/page-id/children")) {
        return new Response(null, { status: 200 });
      }
      return new Response(null, { status: 404 });
    });

    const result = await saveClipToFlowUs(input, config, false, fetcher as typeof fetch);

    expect(result).toMatchObject({
      pageId: "page-id",
      uploadedAssets: 1,
      externalAssets: 0
    });
    expect(receivers.every((receiver) => receiver === globalThis)).toBe(true);
    const append = calls.find((call) => call.url.includes("/blocks/page-id/children"));
    const body = JSON.parse(String(append?.init?.body));
    const image = body.children.find((block: FlowUsBlock) => block.type === "image");
    expect(image.image).toMatchObject({
      type: "file",
      file: {
        oss_name: "oss/cover.png",
        content_type: "image/png"
      }
    });
  });

  it("图片下载失败时保留外链并完成页面写入", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = vi.fn(async (target: RequestInfo | URL, init?: RequestInit) => {
      const url = String(target);
      calls.push({ url, init });
      if (url.endsWith("/v2/pages")) {
        return jsonResponse({ object: "page", id: "page-id" });
      }
      if (url === "https://example.com/cover.png") {
        return new Response(null, { status: 403 });
      }
      if (url.includes("/blocks/page-id/children")) {
        return new Response(null, { status: 200 });
      }
      return new Response(null, { status: 404 });
    });

    const result = await saveClipToFlowUs(input, config, false, fetcher as typeof fetch);

    expect(result.uploadedAssets).toBe(0);
    expect(result.externalAssets).toBe(1);
    expect(result.warnings[0]).toContain("源图片下载失败");
    const append = calls.find((call) => call.url.includes("/blocks/page-id/children"));
    const body = JSON.parse(String(append?.init?.body));
    const image = body.children.find((block: FlowUsBlock) => block.type === "image");
    expect(image.image).toMatchObject({
      type: "external",
      external: { url: "https://example.com/cover.png" }
    });
  });

  it("创建页面请求体变化时轮换幂等键", async () => {
    const pageRequests = new Map<string, string>();
    const idempotencyKeys: string[] = [];
    const fetcher = vi.fn(async function (
      this: unknown,
      target: RequestInfo | URL,
      init?: RequestInit
    ) {
      const url = String(target);
      if (url.endsWith("/v2/pages")) {
        const headers = init?.headers as Record<string, string>;
        const key = headers["Idempotency-Key"];
        const body = String(init?.body);
        const previousBody = pageRequests.get(key);
        if (previousBody && previousBody !== body) {
          return new Response(
            JSON.stringify({
              object: "error",
              status: 409,
              code: "idempotency_conflict",
              message:
                "Idempotency key has already been used with a different request body"
            }),
            {
              status: 409,
              headers: { "Content-Type": "application/json" }
            }
          );
        }
        pageRequests.set(key, body);
        idempotencyKeys.push(key);
        return jsonResponse({
          object: "page",
          id: `page-${pageRequests.size}`
        });
      }
      if (url.includes("/blocks/")) {
        return new Response(null, { status: 200 });
      }
      return new Response(null, { status: 404 });
    });
    const textOnlyInput = {
      ...input,
      markdown: "只有正文",
      copyImages: false
    };
    const textOnlyConfig = {
      ...config,
      copyImages: false
    };

    await saveClipToFlowUs(
      textOnlyInput,
      textOnlyConfig,
      false,
      fetcher as typeof fetch
    );
    await expect(
      saveClipToFlowUs(
        {
          ...textOnlyInput,
          title: "修改后的标题"
        },
        textOnlyConfig,
        false,
        fetcher as typeof fetch
      )
    ).resolves.toMatchObject({
      pageId: "page-2"
    });

    expect(idempotencyKeys).toHaveLength(2);
    expect(idempotencyKeys[0]).not.toBe(idempotencyKeys[1]);
  });

  it("目标是数据库时自动使用数据库标题字段创建页面", async () => {
    const pageBodies: Array<Record<string, unknown>> = [];
    const idempotencyKeys: string[] = [];
    const fetcher = vi.fn(async (
      target: RequestInfo | URL,
      init?: RequestInit
    ) => {
      const url = String(target);
      if (url.endsWith("/v2/pages")) {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        pageBodies.push(body);
        idempotencyKeys.push(
          (init?.headers as Record<string, string>)["Idempotency-Key"]
        );
        if ("page_id" in (body.parent as Record<string, unknown>)) {
          return new Response(
            JSON.stringify({
              object: "error",
              status: 400,
              code: "validation_error",
              message: "Invalid database page properties"
            }),
            {
              status: 400,
              headers: { "Content-Type": "application/json" }
            }
          );
        }
        return jsonResponse({
          object: "page",
          id: "database-row-id",
          url: "https://flowus.cn/database-row-id"
        });
      }
      if (url.endsWith("/v2/databases/parent-id")) {
        return jsonResponse({
          object: "database",
          id: "parent-id",
          properties: {
            名称: {
              id: "title",
              name: "名称",
              type: "title",
              title: {}
            },
            原文链接: {
              id: "source-url",
              name: "原文链接",
              type: "url",
              url: {}
            },
            标签: {
              id: "tags",
              name: "标签",
              type: "multi_select",
              multi_select: { options: [] }
            },
            作者: {
              id: "author",
              name: "作者",
              type: "select",
              select: { options: [] }
            },
            添加时间: {
              id: "added-at",
              name: "添加时间",
              type: "date",
              date: {}
            }
          }
        });
      }
      if (url.includes("/blocks/database-row-id/children")) {
        return new Response(null, { status: 200 });
      }
      return new Response(null, { status: 404 });
    });

    await expect(
      saveClipToFlowUs(
        {
          ...input,
          markdown: "只有正文",
          copyImages: false,
          addedAt: "2026-07-30T08:00:00.000Z",
          source: {
            ...input.source,
            tags: ["AI", "FemTech"]
          }
        },
        {
          ...config,
          copyImages: false
        },
        false,
        fetcher as typeof fetch
      )
    ).resolves.toMatchObject({
      pageId: "database-row-id"
    });

    expect(pageBodies).toHaveLength(2);
    expect(idempotencyKeys[0]).not.toBe(idempotencyKeys[1]);
    expect(pageBodies[1]).toMatchObject({
      parent: { database_id: "parent-id" },
      properties: {
        名称: {
          type: "title"
        },
        原文链接: {
          type: "url",
          url: "https://example.com/article"
        },
        标签: {
          type: "multi_select",
          multi_select: [{ name: "AI" }, { name: "FemTech" }]
        },
        作者: {
          type: "select",
          select: { name: "测试作者" }
        },
        添加时间: {
          type: "date",
          date: {
            start: "2026-07-30T08:00:00.000Z",
            end: null,
            time_zone: null
          }
        }
      }
    });
  });

  it("按 100 个顶层 Block 分批", () => {
    const blocks = Array.from(
      { length: 205 },
      (): FlowUsBlock => ({
        object: "block",
        type: "divider",
        divider: {}
      })
    );
    expect(chunkBlocks(blocks).map((batch) => batch.length)).toEqual([100, 100, 5]);
  });
});

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });
}
