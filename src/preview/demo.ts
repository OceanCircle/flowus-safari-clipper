import { buildAssetManifest, parseMarkdown } from "../shared/markdown";
import type { ClipDraft } from "../shared/model";

const articleMarkdown = `## Safari Web Extension 的组成

Safari Web Extension 使用标准 HTML、CSS 和 JavaScript。扩展由 Manifest、后台 Service Worker、内容脚本和预览界面组成。

> 当前页面的读取由用户点击工具栏触发，权限只覆盖这次操作对应的标签页。

### Manifest 配置

\`\`\`json
{
  "manifest_version": 3,
  "permissions": ["activeTab", "scripting", "storage"],
  "host_permissions": ["https://api.flowus.cn/*"]
}
\`\`\`

### 写入流程

1. 提取正文并转换为 Markdown。
2. 预览标题、正文和资源状态。
3. 创建 FlowUS 页面并上传可访问图片。
4. 将内容按 100 个 Block 一批追加。

| 状态 | 处理 |
|---|---|
| 图片可下载 | 复制到 FlowUS |
| 图片不可下载 | 保留原始链接 |
| 内容写入失败 | 返回已创建页面 ID |

![Safari 开发环境](https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=1200&q=80)

正文提取保持语义层级，链接、代码、列表和表格会映射到对应的 FlowUS Block。`;

const selectionMarkdown = `> 当前页面的读取由用户点击工具栏触发，权限只覆盖这次操作对应的标签页。`;

export async function createDemoDraft(): Promise<ClipDraft> {
  const articleAst = parseMarkdown(articleMarkdown);
  const selectionAst = parseMarkdown(selectionMarkdown);
  return {
    id: "demo-draft",
    source: {
      url: "https://developer.apple.com/documentation/safariservices/safari-web-extensions",
      canonicalUrl:
        "https://developer.apple.com/documentation/safariservices/safari-web-extensions",
      title: "Safari Web Extension 开发指南",
      siteName: "Apple Developer",
      author: "Apple",
      publishedAt: "2026-06-10",
      language: "zh-CN",
      excerpt: "使用标准 Web 技术构建 Safari 扩展。"
    },
    article: {
      markdown: articleMarkdown,
      ast: articleAst,
      assets: await buildAssetManifest(articleAst),
      warnings: ["演示图片在复制失败时会保留原链接"]
    },
    selection: {
      markdown: selectionMarkdown,
      ast: selectionAst,
      assets: [],
      warnings: []
    },
    extractedAt: new Date().toISOString()
  };
}
