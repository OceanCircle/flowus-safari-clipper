// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://example.com/"}

import { beforeEach, describe, expect, it } from "vitest";
import { extractCurrentPage } from "../src/content/extract";

describe("网页提取", () => {
  beforeEach(() => {
    document.head.innerHTML = `
      <title>原始标题</title>
      <meta name="author" content="测试作者">
      <meta property="og:site_name" content="示例站点">
      <meta property="article:published_time" content="2026-07-30">
      <meta property="article:tag" content="Safari">
      <meta property="article:tag" content="网页剪藏">
      <meta name="keywords" content="Safari, 扩展开发">
      <link rel="canonical" href="/canonical">
      <script type="application/ld+json">
        {
          "@type": "Article",
          "keywords": ["扩展开发", "FlowUS"]
        }
      </script>
    `;
    document.body.innerHTML = `
      <article>
        <h1>Safari Web Extension 开发指南</h1>
        <p id="selected">这是被选中的摘要内容。</p>
        <p>${"正文内容用于验证 Readability 提取。".repeat(40)}</p>
        <img src="/images/cover.png" alt="封面">
        <img
          src="data:image/gif;base64,R0lGODlhAQABAAAAACw="
          data-srcset="/images/lazy-small.png 320w, /images/lazy-large.png 1280w"
          alt="懒加载图片"
        >
      </article>
    `;
    window.history.replaceState({}, "", "/post");
    const selection = window.getSelection();
    selection?.removeAllRanges();
    const range = document.createRange();
    range.selectNodeContents(document.querySelector("#selected")!);
    selection?.addRange(range);
  });

  it("提取正文、元数据、选区并规范化资源 URL", async () => {
    const draft = await extractCurrentPage();

    expect(draft.source).toMatchObject({
      canonicalUrl: "https://example.com/canonical",
      siteName: "示例站点",
      author: "测试作者",
      publishedAt: "2026-07-30",
      tags: ["Safari", "网页剪藏", "扩展开发", "FlowUS"]
    });
    expect(draft.article.markdown).toContain("Safari Web Extension 开发指南");
    expect(draft.article.assets[0]?.sourceUrl).toBe(
      "https://example.com/images/cover.png"
    );
    expect(draft.article.assets[1]?.sourceUrl).toBe(
      "https://example.com/images/lazy-large.png"
    );
    expect(draft.selection?.markdown).toContain("这是被选中的摘要内容");
  });

  it("拒绝 canonical 元数据中的非 HTTP 协议", async () => {
    document.querySelector('link[rel="canonical"]')?.setAttribute(
      "href",
      "javascript:alert(1)"
    );

    const draft = await extractCurrentPage();

    expect(draft.source.canonicalUrl).toBe("https://example.com/post");
  });
});
