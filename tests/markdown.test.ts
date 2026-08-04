import { describe, expect, it } from "vitest";
import { buildAssetManifest, collectImageUrls, parseMarkdown } from "../src/shared/markdown";

describe("Markdown 解析", () => {
  it("解析 GFM 表格并保留结构", () => {
    const root = parseMarkdown("| 名称 | 状态 |\n|---|---|\n| 图片 | 完成 |");
    expect(root.children[0]?.type).toBe("table");
  });

  it("规范化并去重图片 URL", async () => {
    const root = parseMarkdown(
      "![封面](/cover.png)\n\n![重复](https://example.com/cover.png#fragment)"
    );
    const assets = await buildAssetManifest(root, "https://example.com/article");
    expect(assets).toHaveLength(1);
    expect(assets[0]).toMatchObject({
      sourceUrl: "https://example.com/cover.png",
      alt: "封面",
      status: "pending"
    });
    expect(assets[0].sourceHash).toHaveLength(64);
    expect(collectImageUrls(root, "https://example.com/article")).toEqual([
      "https://example.com/cover.png",
      "https://example.com/cover.png"
    ]);
  });
});
