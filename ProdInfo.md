# Zoom Catch

一个基于 Chrome Manifest V3 的浏览器扩展，用于在任意网页上通过"数字抽选"的方式调整页面缩放比例。

## 产品概述

**产品定位**：轻量级网页缩放工具，将单调的缩放操作转化为一种带有游戏感的数字抽选体验。

**核心功能**：
- 点击浏览器工具栏图标，在当前页面右上角弹出控制浮层
- 数字在 0.10 ~ 最大值之间以每 10ms +0.01 的速度循环递增
- 最大值可通过输入框自定义设置，默认为 3.00
- 暂停数字后可将当前值应用为页面缩放比例
- 浮层大小固定，不随页面缩放变化
- 支持一键恢复原始缩放比例

## 技术架构

### 目录结构

```
/
├── manifest.json          # 扩展清单（MV3）
├── background.js          # Service Worker，监听工具栏点击并转发消息
├── content.js             # 内容脚本，动态注入浮层与交互逻辑
├── styles.css             # 浮层样式
├── icon16.png             # 16x16 图标
├── icon32.png             # 32x32 图标
├── icon48.png             # 48x48 图标
└── icon128.png            # 128x128 图标
```

### 核心模块

| 模块 | 文件 | 职责 |
|------|------|------|
| 扩展注册 | `manifest.json` | 声明 MV3 清单、权限、内容脚本注入规则 |
| 消息中转 | `background.js` | 监听 `chrome.action.onClicked`，向当前 tab 发送 `showPanel` 消息 |
| UI 与交互 | `content.js` | 动态创建浮层 DOM、管理数字循环、处理缩放逻辑、自定义最大值 |
| 视觉样式 | `styles.css` | 浮层的定位、排版、按钮配色、输入框样式 |

### 工作流程

```
用户点击扩展图标
    ↓
background.js 接收点击事件
    ↓
chrome.tabs.sendMessage(tab.id, { action: "showPanel" })
    ↓
content.js 监听消息并调用 showPanel()
    ├── 记录当前页面 zoom 作为 originalZoom
    ├── createPanel() 创建 DOM 并插入 document.body
    │   ├── 数字显示区
    │   ├── 最大值输入框 + 确定按钮
    │   └── 操作按钮区（暂停/重开/应用/恢复）
    └── startLoop() 启动 10ms 定时器
    ↓
用户交互
    ├── [确定] → confirmInput() → 校验输入、补齐小数位、更新 customMaxValue
    ├── [暂停] → pauseLoop() → 停止定时器，切换按钮显示
    ├── [重开] → resetLoop() → 重置为 0.10 并重启
    ├── [应用] → applyZoom() → 设置 document.body.style.zoom
    │                    并为浮层添加反向 transform 抵消缩放
    └── [恢复] → restoreZoom() → 恢复 originalZoom
    ↓
点击浮层背景或 × 按钮 → hidePanel() → 移除 DOM 并清理定时器
```

## 功能规格

### 数字循环

- **范围**：0.10 ~ customMaxValue（用户自定义，默认 3.00）
- **步进**：每次 +0.01，超过最大值自动回到 0.10
- **刷新间隔**：10ms
- **显示格式**：保留 2 位小数（`toFixed(2)`）

### 最大值输入框

- **位置**：数字显示下方，按钮上方
- **输入范围**：(0.1, 3]，即大于 0.1 且不超过 3
- **精度**：保留 2 位小数
- **校验逻辑**：
  - 输入值不在有效范围内时，恢复为当前 `customMaxValue`
  - 输入值小数位数不足时，点击确定后自动补齐（如输入 `1` → 显示 `1.00`）
- **生效时机**：点击确定按钮后，下一次数字循环立即使用新最大值

### 按钮状态机

| 状态 | 暂停按钮 | 重开按钮 | 应用按钮 | 恢复按钮 |
|------|---------|---------|---------|---------|
| **循环中（isRunning=true）** | 显示，可用 | 隐藏 | 禁用 | 可用 |
| **已暂停（isRunning=false）** | 隐藏 | 显示，可用 | 可用 | 可用 |

### 浮层与缩放

- **页面缩放实现**：`document.body.style.zoom = currentValue`
- **浮层尺寸恒定**：应用缩放时为浮层 content 添加 `transform: scale(1 / currentValue)` 抵消页面 zoom 影响
- **变换原点**：`transform-origin: top right`，与浮层右上角定位一致
- **位置固定**：`top: 60px; right: 10px`，每次应用缩放时显式重置

## 样式规范

### 浮层容器

| 元素 | 样式属性 | 值 |
|------|---------|-----|
| 浮层宽度 | `width` | 200px |
| 浮层圆角 | `border-radius` | 12px |
| 浮层边框 | `border` | 1px solid #e0e0e0 |
| 浮层阴影 | `box-shadow` | 0 4px 20px rgba(0, 0, 0, 0.2) |
| 层级 | `z-index` | 2147483647 |

### 数字显示

| 元素 | 样式属性 | 值 |
|------|---------|-----|
| 字号 | `font-size` | 56px |
| 字重 | `font-weight` | 700 |
| 对齐 | `text-align` | center |
| 排版 | `font-variant-numeric` | tabular-nums |

### 最大值输入区

| 元素 | 样式属性 | 值 |
|------|---------|-----|
| 行布局 | `display` | flex，gap 4px |
| 标签字号 | `font-size` | 12px |
| 标签颜色 | `color` | #666 |
| 输入框 padding | `padding` | 6px 8px |
| 输入框字号 | `font-size` | 12px |
| 输入框圆角 | `border-radius` | 6px |
| 输入框聚焦边框 | `border-color` | #4A90D9 |
| 确定按钮 padding | `padding` | 6px 10px |
| 确定按钮字号 | `font-size` | 12px |
| 确定按钮圆角 | `border-radius` | 6px |
| 确定按钮色 | `background` | #4A90D9（悬停 #3A7BC8） |

### 操作按钮

| 元素 | 样式属性 | 值 |
|------|---------|-----|
| 按钮间距 | `gap` | 8px |
| 按钮圆角 | `border-radius` | 8px |
| 暂停按钮色 | `background` | #4A90D9（悬停 #3A7BC8） |
| 应用按钮色 | `background` | #4CAF50（悬停 #43A047） |
| 恢复按钮色 | `background` | #FF9800（悬停 #F57C00） |
| 重开按钮色 | `background` | #9C27B0（悬停 #7B1FA2） |
| 禁用状态 | `opacity` | 0.5 |

## 权限与作用域

- **`activeTab`**：允许扩展与当前活动标签页交互
- **`<all_urls>`（host_permissions）**：在所有网页上注入内容脚本
- **`run_at: document_end`**：内容脚本在 DOM 构建完成后、子资源加载完成前注入

## 关键实现要点

### 浮层反向缩放抵消

由于 `document.body.style.zoom` 会作用于所有 body 子孙元素，浮层也会被一起缩放。解决方案是在 `applyZoom` / `restoreZoom` 中为浮层 content 元素添加反向 `transform: scale(1 / zoomValue)`：

```js
content.style.transform = `scale(${1 / currentValue})`;
content.style.transformOrigin = "top right";
```

`transform` 不会影响其子元素内部的 `document.body.style.zoom` 效果，而是独立于 zoom 对浮层本身进行反向补偿，从而使浮层在视觉上保持恒定大小。

### 数字精度处理

由于浮点数运算会产生 `0.10 + 0.01 = 0.11000000000000001` 之类的舍入误差，每次步进后使用 `Math.round(value * 100) / 100` 保留两位小数精度。

### 最大值校验与补齐

```js
function confirmInput(maxInput) {
  const raw = parseFloat(maxInput.value);
  // 校验：必须是 (0.1, 3]
  if (isNaN(raw) || raw <= 0.1 || raw > 3) {
    maxInput.value = customMaxValue.toFixed(2);
    return;
  }
  // 补齐2位小数
  const fixed = Math.round(raw * 100) / 100;
  maxInput.value = fixed.toFixed(2);
  customMaxValue = fixed;
}
```

### 避免内存泄漏

每次 `showPanel()` 调用前先检查并清理旧 panel（`if (panel) hidePanel()`），确保定时器和 DOM 不会累积。`hidePanel()` 同时清理 `intervalId` 和 `panel` 引用。

## 开发与调试

### 加载扩展（Chrome）

1. 打开 `chrome://extensions`
2. 右上角开启"开发者模式"
3. 点击"加载已解压的扩展程序"，选择本项目根目录
4. 在任意网页点击工具栏图标使用

### 调试入口

- **Service Worker**：`chrome://extensions` → 本扩展 → "Service Worker" → 调试 background.js
- **内容脚本**：在目标网页上按 F12 → Sources → Content scripts → Zoom Catch → content.js

### 修改默认参数

编辑 `content.js`：
- 修改默认最大值：`customMaxValue = 3.00` 中的 `3.00`
- 修改步进：`currentValue + 0.01` 中的 `0.01`
- 修改刷新间隔：`setInterval(..., 10)` 中的 `10`

## 兼容性

| 平台 | 最低版本 | 说明 |
|------|---------|------|
| Chrome | 88+ | MV3 原生支持 |
| Edge | 88+ | 同 Chrome 内核 |
| Firefox | 109+ | MV3 支持需额外测试 |

## 版本历史

| 版本 | 变更 |
|------|------|
| 1.0 | 初始版本，数字抽选式缩放控制，浮层固定大小，范围 0.10-3.00 |
| 1.1 | 新增最大值自定义输入框，支持用户设置循环上限，实时生效 |