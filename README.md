---
author: FlowUS Safari Clipper contributors
date: 2026-08-04
status: active
---

# FlowUS Safari 网页剪藏

一个面向 macOS Safari 的开源网页剪藏扩展. 点击 Safari 工具栏按钮后, 扩展提取当前页面正文或选中内容, 提供预览与轻量编辑, 再通过 FlowUS V2 API (应用程序编程接口) 保存.

> 本项目由社区独立开发, 与 FlowUS 官方无隶属或背书关系.

## 功能

- 使用 Mozilla Readability (正文提取库) 提取文章主体和元数据.
- 支持正文模式与选中内容模式.
- 预览并编辑标题和 Markdown (标记语言) 正文.
- 映射标题, 段落, 引用, 代码, 列表, 表格和图片到 FlowUS Block (内容块).
- 优先复制图片到 FlowUS, 失败时保留原始 URL (统一资源定位符) 并显示警告.
- 支持普通页面和数据库目标, 数据库可自动填写 `原文链接`, `标签`, `作者` 和 `添加时间`.
- Token (访问令牌) 仅保存在 Safari 扩展的 `storage.local` (本地存储).

## 环境要求

- macOS 与 Safari 16.4 或更高版本.
- 完整 Xcode (苹果集成开发环境).
- Node.js 20 或更高版本.
- 支持 FlowUS V2 API 的付费空间.
- FlowUS Integration Token (集成访问令牌), 至少具备 `pages.write` 和 `blocks.write` 权限. 数据库目标还需要 `databases.read`.

## 本地开发

```bash
npm ci
npm run dev -- --port 4173
```

打开 `http://127.0.0.1:4173/preview.html?demo=1`. 演示模式不会向 FlowUS 发起真实请求.

完整检查:

```bash
npm run check
```

该命令运行 Vitest (测试框架), TypeScript (类型检查), Vite (构建工具) 和扩展脚本打包. 标准 Web Extension (网页扩展) 输出到 `dist/`.

## 生成 Safari App

1. 安装并启动完整 Xcode.
2. 将命令行开发工具切换到 Xcode:

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
```

3. 使用自己的反向域名 Bundle ID (包标识符) 生成宿主工程:

```bash
scripts/convert-to-safari.sh com.example.FlowUSClipper
```

4. 打开 `.build/safari-app/FlowUSClipper/FlowUSClipper.xcodeproj`.
5. 为 macOS App 和 Extension (扩展) 两个 Target (构建目标) 选择同一个 Signing Team (签名团队).
6. 在 Xcode 中运行 `FlowUSClipper` Scheme (构建方案).
7. 打开 Safari `设置 > 扩展`, 启用 `FlowUS 剪藏`.

重复生成时显式允许覆盖:

```bash
FORCE=1 scripts/convert-to-safari.sh com.example.FlowUSClipper
```

Xcode 26 转换器要求 Bundle ID 最后一段与 `APP_NAME` 完全一致, 包括大小写. 默认 `APP_NAME` 为 `FlowUSClipper`.

## FlowUS 配置

1. 在 FlowUS 空间后台创建 Integration (集成), 授予所需权限.
2. 点击预览页右上角的 `连接设置`.
3. 粘贴 Integration Token.
4. 填写目标父页面 ID. FlowUS 页面链接末尾的 UUID 即页面 ID; 留空时由 FlowUS 在工作区根位置创建页面.
5. 点击 `测试连接`, 再保存设置.

请先用短文章执行一次真实剪藏. 图片复制会按来源域请求 Safari 可选网站权限; 拒绝授权不会阻断正文保存.

## 分发边界

| 形式 | 用途 | 限制 |
|---|---|---|
| GitHub 源码 | 公开审查, 自行构建 | 使用者需要 Xcode 和自己的签名 Team |
| Personal Team Debug App | 本机开发测试 | 不适合向其他用户长期分发 |
| Developer ID 安装包 | App Store 外分发 | 需要付费 Apple Developer Program, Developer ID 签名, 公证与 Staple (票据装订) |
| Mac App Store | 商店发布 | 需要付费账号, App Store 签名和审核 |

`.appex` 是宿主 App 内嵌扩展, 不能作为独立安装文件分发. 仓库默认不提交 `.build/`, `dist/` 或签名产物. GitHub Release (发布版本) 若提供可安装二进制, 仍应完成 Developer ID 签名和 Apple 公证.

## 项目结构

```text
public/manifest.json          Manifest V3 清单
src/content/                  页面正文与选区提取
src/background/               扩展事件与保存编排
src/shared/flowus/            FlowUS V2 客户端与 Block 映射
src/preview/                  React 预览与配置界面
tests/                        核心回归测试
scripts/convert-to-safari.sh  Safari Xcode 工程转换
```

## 安全

- 不要将 Token, 证书, 私钥, Provisioning Profile (描述文件) 或个人页面 ID 提交到 Git, Issue (问题单), 日志和截图.
- 图片请求使用 `credentials: omit`, 不携带网页 Cookie (浏览器凭据).
- 仅接受 HTTP/HTTPS 链接. 单张图片上限为 20 MB.
- 安全问题请遵循 [SECURITY.md](SECURITY.md) 的私密报告流程.

## 已知限制

- 当前只支持 FlowUS 输出.
- AI (人工智能) 摘要, 生成式标签和站点级提取规则未纳入当前版本.
- 复杂 SPA (单页应用), 登录后页面和强反爬页面的提取效果取决于网页结构.
- 非幂等 Block 追加请求不会自动重试. 部分成功时应先在 FlowUS 检查已创建页面.

贡献流程见 [CONTRIBUTING.md](CONTRIBUTING.md), 版本记录见 [CHANGELOG.md](CHANGELOG.md). 项目采用 [MIT License](LICENSE).
