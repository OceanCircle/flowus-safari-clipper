import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { requestImagePermissions } from "../src/preview/extension";

const manifest = JSON.parse(
  readFileSync(new URL("../public/manifest.json", import.meta.url), "utf8")
) as {
  icons?: Record<string, string>;
  action?: {
    default_icon?: Record<string, string>;
  };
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

describe("扩展图标", () => {
  it("声明所有 Safari 与工具栏需要的图标资源", () => {
    expect(manifest.icons).toEqual({
      "16": "icons/flowus-clipper-16.png",
      "32": "icons/flowus-clipper-32.png",
      "48": "icons/flowus-clipper-48.png",
      "128": "icons/flowus-clipper-128.png"
    });
    expect(manifest.action?.default_icon).toEqual({
      "16": "icons/flowus-clipper-16.png",
      "32": "icons/flowus-clipper-32.png"
    });
    for (const path of Object.values(manifest.icons ?? {})) {
      expect(existsSync(new URL(`../public/${path}`, import.meta.url))).toBe(true);
    }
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
