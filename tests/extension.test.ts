import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { requestImagePermissions } from "../src/preview/extension";

const manifest = JSON.parse(
  readFileSync(new URL("../public/manifest.json", import.meta.url), "utf8")
) as {
  background?: {
    scripts?: string[];
    service_worker?: string;
  };
};

describe("后台兼容性", () => {
  it("同时声明 Safari 事件页与 Chromium Service Worker", () => {
    expect(manifest.background).toEqual({
      scripts: ["assets/background.js"],
      service_worker: "assets/background.js"
    });
  });
});

describe("图片来源权限", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("在用户操作链路中直接申请去重后的来源域权限", async () => {
    const request = vi.fn(async () => true);
    vi.stubGlobal("chrome", {
      runtime: { id: "test-extension" },
      permissions: { request }
    });

    await expect(
      requestImagePermissions(
        [
          "![一](https://cdn.example.com/a.png)",
          "![二](https://cdn.example.com/b.png)",
          "![三](https://static.example.org/c.png)"
        ].join("\n\n"),
        "https://example.com/article"
      )
    ).resolves.toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith({
      origins: [
        "https://cdn.example.com/*",
        "https://static.example.org/*"
      ]
    });
  });

  it("没有图片时不申请权限", async () => {
    const request = vi.fn(async () => true);
    vi.stubGlobal("chrome", {
      runtime: { id: "test-extension" },
      permissions: { request }
    });

    await expect(
      requestImagePermissions("只有正文", "https://example.com/article")
    ).resolves.toBe(true);
    expect(request).not.toHaveBeenCalled();
  });
});
