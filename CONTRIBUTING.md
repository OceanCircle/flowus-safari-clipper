---
author: FlowUS Safari Clipper contributors
date: 2026-08-04
status: active
---

# 贡献指南

## 开发流程

1. 使用 Node.js 20 或更高版本运行 `npm ci`.
2. 修改前阅读相关 Module (模块) 的调用方和测试.
3. 保持改动聚焦, 不提交生成目录或个人配置.
4. 运行完整检查:

```bash
npm run check
```

5. 涉及 Safari 行为时, 使用 Xcode 生成宿主 App 并在 Safari 中执行真实验收.

## Pull Request

- 说明用户可观察到的变化, 验证命令和结果.
- 新行为需要回归测试.
- 不要提交 FlowUS Token, 页面 ID, Apple Team ID, 证书, 签名产物或截图中的隐私信息.
- 保持 Manifest, `package.json` 和 Changelog (变更日志) 的版本一致.

## 代码约定

- 使用 TypeScript 严格模式和现有目录结构.
- 保留 `src/content`, `src/background`, `src/shared/flowus` 与 `src/preview` 的职责划分.
- 只有出现两个真实 Adapter (适配器) 时才新增通用 Seam (接缝).
- 用户可见错误应可操作, 不在日志中包含 Token 或完整请求数据.

安全漏洞请按 [SECURITY.md](SECURITY.md) 私密报告, 不要创建公开 Issue.
