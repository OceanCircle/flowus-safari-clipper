import { describe, expect, it } from "vitest";
import { markdownAstToFlowUsBlocks } from "../src/shared/flowus/blocks";
import { parseMarkdown } from "../src/shared/markdown";
import type { UploadedAsset } from "../src/shared/model";

describe("FlowUS Block 转换", () => {
  it("转换标题、富文本样式、列表和表格", () => {
    const root = parseMarkdown(
      [
        "## 方法",
        "",
        "这是 **重点** 和 [来源](https://example.com)。",
        "",
        "- 第一项",
        "- 第二项",
        "",
        "| 指标 | 值 |",
        "|---|---:|",
        "| 成功率 | 98% |"
      ].join("\n")
    );
    const blocks = markdownAstToFlowUsBlocks(root);

    expect(blocks.map((block) => block.type)).toEqual([
      "heading_2",
      "paragraph",
      "bulleted_list_item",
      "bulleted_list_item",
      "table"
    ]);
    const paragraph = blocks[1].paragraph as {
      rich_text: Array<{ plain_text: string; annotations: { bold: boolean }; href: string | null }>;
    };
    expect(paragraph.rich_text.some((item) => item.plain_text === "重点" && item.annotations.bold))
      .toBe(true);
    expect(paragraph.rich_text.some((item) => item.href === "https://example.com"))
      .toBe(true);
    expect((blocks[4].children as unknown[])).toHaveLength(2);
  });

  it("优先使用已上传图片并对其他图片保留外链", () => {
    const uploaded: UploadedAsset = {
      sourceUrl: "https://example.com/a.png",
      ossName: "oss/a.png",
      contentType: "image/png",
      size: 123,
      byteHash: "abc"
    };
    const root = parseMarkdown(
      "![已上传](https://example.com/a.png)\n\n![外链](https://example.com/b.png)"
    );
    const blocks = markdownAstToFlowUsBlocks(
      root,
      new Map([[uploaded.sourceUrl, uploaded]])
    );
    expect((blocks[0].image as { type: string }).type).toBe("file");
    expect((blocks[1].image as { type: string }).type).toBe("external");
  });

  it("将非 HTTP 链接和图片降级为纯文本", () => {
    const root = parseMarkdown(
      "[危险链接](javascript:alert(1))\n\n![危险图片](javascript:alert(2))"
    );
    const blocks = markdownAstToFlowUsBlocks(root);

    const paragraph = blocks[0].paragraph as {
      rich_text: Array<{ plain_text: string; href: string | null }>;
    };
    expect(paragraph.rich_text).toEqual([
      expect.objectContaining({ plain_text: "危险链接", href: null })
    ]);
    expect(blocks[1]).toMatchObject({
      type: "paragraph",
      paragraph: {
        rich_text: [expect.objectContaining({ plain_text: "危险图片", href: null })]
      }
    });
  });
});
