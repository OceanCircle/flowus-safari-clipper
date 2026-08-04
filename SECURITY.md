---
author: FlowUS Safari Clipper contributors
date: 2026-08-04
status: active
---

# 安全策略

## 支持版本

安全修复仅保证覆盖最新发布版本和 `main` 分支.

## 报告漏洞

请使用 GitHub 仓库的 `Security > Report a vulnerability` 私密报告功能. 不要公开提交包含以下内容的 Issue:

- FlowUS Integration Token.
- 个人页面, 工作区或请求标识符.
- Apple 证书, 私钥或 Provisioning Profile (描述文件).
- 可直接利用的漏洞细节.

报告应包含受影响版本, 复现步骤, 预期影响和建议缓解方式. 维护者确认前请勿公开披露.

## 凭据处理

扩展当前将 FlowUS Token 保存在 Safari 扩展的 `storage.local`. 共享 Mac, 恶意本地进程和已获得浏览器配置访问权的攻击者不在该存储模型的防护范围内. 正式分发版本应评估原生 Keychain (钥匙串) 或 OAuth (开放授权).
