---
author: Codex
date: 2026-08-04
status: active
---

# FlowUS 剪藏界面规格

## 设计方向

- 类型: macOS 生产力工具, 安静, 精确, 低装饰.
- 容器: 顶部工具栏 + 左状态栏 + 中央编辑区 + 右检查器.
- 背景: 主画布纯白, 工具栏与侧栏使用极浅中性灰.
- 禁止: Marketing hero (营销首屏), Gradient (渐变), 装饰性 Badge (徽章), 嵌套 Card (卡片), 大圆角和悬浮分区.

## Design token (设计令牌)

| 名称 | 值 | 用途 |
|---|---|---|
| `--canvas` | `#ffffff` | 主编辑画布 |
| `--chrome` | `#f4f6f8` | 工具栏和侧栏 |
| `--text` | `#191c22` | 主文本 |
| `--muted` | `#626975` | 次级文本 |
| `--border` | `#dde1e7` | 分隔线 |
| `--accent` | `#4b6fa8` | 主操作和成功状态 |
| `--accent-hover` | `#3d5c89` | 主操作悬停 |
| `--accent-soft` | `#eff2f7` | 选中和柔和状态 |
| `--accent-border` | `#c8d3e1` | 强调边框 |
| `--warning` | `#a15c00` | 资源降级 |
| `--warning-bg` | `#fff5e6` | 资源降级背景 |
| `--danger` | `#b42318` | 保存错误 |
| `--radius` | `6px` | 控件最大圆角 |

## Typography (排版)

- 字体: `-apple-system`, `BlinkMacSystemFont`, `"SF Pro Text"`, `"PingFang SC"`, `sans-serif`.
- 文档标题: 28px / 36px / 650.
- 正文: 15px / 26px / 400.
- 控件: 13px / 18px / 500.
- 标签: 12px / 16px / 600.
- Letter spacing (字距): 0.

## 布局

- 顶部工具栏: 56px.
- 左状态栏: 232px.
- 中央编辑区: 最小 520px, 自适应.
- 右检查器: 320px.
- 小于 1,080px 时隐藏左栏, 保留中央与右栏.
- 小于 760px 时改为单列, 右检查器置于正文后.

## 可见文案

- `FlowUS 剪藏`
- `正文`
- `选中内容`
- `预览`
- `Markdown`
- `目标位置`
- `图片资源`
- `保存到 FlowUS`
- `连接设置`
- `重新提取`
- `父页面 ID`
- `优先复制到 FlowUS`
- `保存后打开页面`

## Icon (图标)

- 使用 Lucide (线性图标库).
- 保存: `Save`.
- 重新提取: `RotateCcw`.
- 设置: `Settings`.
- 正文: `FileText`.
- 选区: `MousePointer2`.
- 资源: `Image`.
- 警告: `TriangleAlert`.
- 外链: `ExternalLink`.
- 成功: `CircleCheck`.

## 状态

- 加载: 中央状态行, 不改变布局尺寸.
- 提取失败: 中央错误状态 + `重新提取`.
- 未连接: 右检查器显示 `未连接` 和设置按钮.
- 保存中: 主按钮固定宽度, Spinner (加载指示器) 替换图标.
- 保存成功: 工具栏下方低饱和钢蓝状态条, 可打开结果页面.
- 部分成功: 页面已创建但内容追加失败时显示页面 ID 和请求 ID.

## 验证状态

- 桌面 1280×720 与移动端 390×844 已完成布局验证.
- 连接设置弹窗, 保存成功状态和 Focus Ring (焦点环) 已完成视觉验证.
- 源码与构建产物不包含绿色 CSS (层叠样式表) 色值.
