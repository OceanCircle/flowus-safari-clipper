import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CONFIG_STORAGE_KEY,
  loadFlowUsConfig
} from "../src/shared/storage";

describe("FlowUS 默认父页面", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("没有已保存配置时不预设维护者页面", async () => {
    stubStoredConfig(undefined);

    await expect(loadFlowUsConfig()).resolves.toMatchObject({
      parentPageId: ""
    });
  });

  it("旧配置的空父页面保持为空并保留其他设置", async () => {
    stubStoredConfig({
      token: "saved-token",
      parentPageId: "",
      copyImages: false,
      openAfterSave: false
    });

    await expect(loadFlowUsConfig()).resolves.toEqual({
      token: "saved-token",
      parentPageId: "",
      copyImages: false,
      openAfterSave: false
    });
  });

  it("纯空格父页面规范化为空", async () => {
    stubStoredConfig({ parentPageId: "   " });

    await expect(loadFlowUsConfig()).resolves.toMatchObject({
      parentPageId: ""
    });
  });

  it("保留用户设置的其他父页面", async () => {
    stubStoredConfig({
      parentPageId: "custom-parent-page-id"
    });

    await expect(loadFlowUsConfig()).resolves.toMatchObject({
      parentPageId: "custom-parent-page-id"
    });
  });
});

function stubStoredConfig(value: unknown): void {
  vi.stubGlobal("chrome", {
    storage: {
      local: {
        get: vi.fn(async () =>
          value === undefined ? {} : { [CONFIG_STORAGE_KEY]: value }
        )
      }
    }
  });
}
