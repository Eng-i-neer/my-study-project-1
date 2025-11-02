# Markdown 渲染系统使用指南

## 概述

本项目实现了一套基于 `rich-text` 组件的 Markdown 渲染系统，专门适配 uni-app App/Harmony 环境，**不依赖 marked 库**，支持流式输出和实时更新。

## 架构设计

### 1. 核心模块

- **`common/markdown-utils.js`** - Markdown 转换工具模块
  - `markdownToHtml()` - 完整的 Markdown → HTML 转换（支持标题、列表、代码块等）
  - `markdownToNodes()` - Markdown → rich-text nodes（推荐使用）
  - `markdownToHtmlSimple()` - 简化版转换（仅基础语法，性能更好）

- **`components/MarkdownRenderer.vue`** - 可复用的 Markdown 渲染组件
  - 基于 `rich-text` 组件
  - 支持流式内容自动更新
  - 跨端兼容（H5/App/小程序/Harmony）

### 2. 渲染流程

```
Markdown 文本
    ↓
markdownToHtml() - 转换为 HTML
    ↓
html-parser.js - 解析 HTML 为 AST
    ↓
rich-text nodes - 供 uni-app rich-text 组件使用
    ↓
屏幕渲染
```

## 支持的 Markdown 语法

### 基础语法

| 语法 | 示例 | 渲染效果 |
|------|------|---------|
| **粗体** | `**粗体**` | **粗体** |
| *斜体* | `*斜体*` | *斜体* |
| `行内代码` | `` `code` `` | `code` |
| ~~删除线~~ | `~~删除~~` | ~~删除~~ |
| [链接](url) | `[text](url)` | 可点击链接 |

### 块级元素

#### 标题
```markdown
# H1 标题
## H2 标题
### H3 标题
```

#### 代码块
````markdown
```javascript
const hello = 'world'
```
````

#### 列表
```markdown
- 无序列表项 1
- 无序列表项 2

1. 有序列表项 1
2. 有序列表项 2
```

#### 引用
```markdown
> 这是一段引用文本
```

#### 水平线
```markdown
---
***
```

## 使用方法

### 方法 1: 使用 MarkdownRenderer 组件（推荐）

这是最简单的方式，适合大多数场景：

```vue
<template>
  <view>
    <!-- 静态内容 -->
    <MarkdownRenderer :content="markdownText" />
    
    <!-- 流式内容（自动更新） -->
    <MarkdownRenderer :content="streamingContent" />
    
    <!-- 自定义空内容提示 -->
    <MarkdownRenderer 
      :content="content" 
      empty-text="暂无数据" 
    />
  </view>
</template>

<script setup>
import { ref } from 'vue'
import MarkdownRenderer from '@/components/MarkdownRenderer.vue'

const markdownText = ref('# 标题\n\n这是**粗体**和*斜体*文本。')

// 流式更新示例
const streamingContent = ref('')
function streamData() {
  const text = '# AI 回答\n\n正在生成内容...'
  let i = 0
  const timer = setInterval(() => {
    if (i < text.length) {
      streamingContent.value += text[i++]
    } else {
      clearInterval(timer)
    }
  }, 50)
}
</script>
```

### 方法 2: 直接使用工具函数

如果需要更细粒度的控制：

```vue
<template>
  <view>
    <rich-text :nodes="markdownNodes" />
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { markdownToNodes } from '@/common/markdown-utils.js'

const markdownText = '**Hello** *World*'

// 计算属性，自动响应变化
const markdownNodes = computed(() => {
  return markdownToNodes(markdownText)
})
</script>
```

### 方法 3: 获取 HTML 字符串

如果需要 HTML 格式（注意：不推荐在 App 中使用 v-html）：

```javascript
import { markdownToHtml } from '@/common/markdown-utils.js'

const markdown = '# 标题\n\n**粗体**文本'
const html = markdownToHtml(markdown)
// 输出: '<h1>标题</h1><p><strong>粗体</strong>文本</p>'
```

## 流式输出示例

### ExplanationPopup 中的应用

```vue
<template>
  <view class="popup">
    <!-- 流式显示 AI 回答 -->
    <MarkdownRenderer 
      v-if="streamingContent" 
      :content="streamingContent" 
    />
    <text v-if="isStreaming" class="cursor">|</text>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import MarkdownRenderer from '@/components/MarkdownRenderer.vue'

const streamingContent = ref('')
const isStreaming = ref(false)

// WebSocket 流式接收
function startStreaming() {
  isStreaming.value = true
  streamingContent.value = ''
  
  const ws = new WebSocket('ws://...')
  ws.onmessage = (event) => {
    // 直接追加内容，组件会自动重新渲染
    streamingContent.value += event.data
  }
  ws.onclose = () => {
    isStreaming.value = false
  }
}
</script>
```

## 性能优化

### 1. 使用 computed 缓存

```javascript
import { computed } from 'vue'
import { markdownToNodes } from '@/common/markdown-utils.js'

// ✅ 推荐：只在内容变化时重新计算
const nodes = computed(() => markdownToNodes(content.value))

// ❌ 不推荐：每次渲染都重新计算
const nodes = markdownToNodes(content.value)
```

### 2. 流式更新的节流

对于高频更新的流式场景，可以考虑节流：

```javascript
import { ref } from 'vue'
import { debounce } from 'lodash-es' // 或自己实现

const streamingContent = ref('')
const displayContent = ref('')

// 节流更新（每 100ms 最多更新一次）
const updateDisplay = debounce(() => {
  displayContent.value = streamingContent.value
}, 100)

// 接收流式数据
ws.onmessage = (event) => {
  streamingContent.value += event.data
  updateDisplay()
}
```

## 扩展 Markdown 语法

如需支持更多语法，编辑 `common/markdown-utils.js`：

```javascript
export function markdownToHtml(content) {
  // ... 现有代码 ...
  
  // 添加新语法：高亮标记 ==text==
  text = text.replace(/==(.+?)==/g, '<mark>$1</mark>')
  
  // 添加新语法：下标 ~text~
  text = text.replace(/~(.+?)~/g, '<sub>$1</sub>')
  
  return text
}
```

## 样式自定义

### 1. 全局样式（App.vue）

```css
/* App.vue */
<style>
/* 影响所有 MarkdownRenderer 组件 */
.markdown-content code {
  background-color: #f0f0f0;
  color: #e83e8c;
  padding: 2px 6px;
  border-radius: 3px;
}

.markdown-content h1 {
  font-size: 32rpx;
  color: #333;
  margin: 20rpx 0;
}
</style>
```

### 2. 组件内样式（scoped）

```vue
<template>
  <MarkdownRenderer :content="text" class="custom-markdown" />
</template>

<style scoped>
/* 仅影响当前组件 */
.custom-markdown {
  padding: 20rpx;
  background: #f9f9f9;
}
</style>
```

## 平台兼容性

| 平台 | 支持 | 备注 |
|------|------|------|
| H5 | ✅ | 完全支持 |
| App (iOS/Android) | ✅ | 推荐使用 |
| 微信小程序 | ✅ | 部分样式可能受限 |
| **Harmony (鸿蒙)** | ✅ | **主要目标平台** |
| nvue | ⚠️ | 需测试，可能需调整 |

## 故障排除

### 问题 1: 样式不生效

**原因**: `rich-text` 组件的样式支持有限

**解决方案**: 
1. 优先在 `markdown-utils.js` 中通过内联样式设置
2. 使用全局样式（非 scoped）
3. 参考 uni-app 官方文档的 rich-text 样式限制

### 问题 2: 流式更新卡顿

**原因**: 频繁的 DOM 更新

**解决方案**:
1. 使用节流/防抖
2. 降低更新频率（如每 100ms 更新一次）
3. 使用简化模式 `markdownToHtmlSimple()`

### 问题 3: 特殊字符显示异常

**原因**: HTML 实体未正确转义

**解决方案**:
查看 `markdown-utils.js` 中的 `markdownToHtml()` 函数，确保特殊字符被正确转义：

```javascript
text = text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
```

## 迁移指南

### 从 v-html 迁移到 rich-text

**之前（使用 v-html）:**
```vue
<view v-html="htmlContent"></view>
```

**之后（使用 MarkdownRenderer）:**
```vue
<MarkdownRenderer :content="markdownContent" />
```

### 从 marked.js 迁移

**之前:**
```javascript
import marked from 'marked'
const html = marked(markdown)
```

**之后:**
```javascript
import { markdownToHtml } from '@/common/markdown-utils.js'
const html = markdownToHtml(markdown)
```

## 最佳实践

1. ✅ **优先使用 `MarkdownRenderer` 组件** - 简单、可维护
2. ✅ **使用 computed 缓存转换结果** - 避免重复计算
3. ✅ **流式场景考虑节流** - 提升性能
4. ✅ **测试各平台兼容性** - 特别是 Harmony
5. ❌ **避免在 App 中使用 v-html** - 安全性和兼容性问题
6. ❌ **避免过度复杂的 Markdown** - rich-text 能力有限

## 参考资料

- [uni-app rich-text 组件文档](https://uniapp.dcloud.net.cn/component/rich-text.html)
- [Markdown 语法指南](https://www.markdownguide.org/)
- [html-parser.js 源码](../common/html-parser.js)

## 更新日志

### v1.0.0 (2025-10-22)
- ✨ 初始版本
- ✨ 支持流式输出
- ✨ 基于 rich-text 组件，适配 Harmony
- ✨ 不依赖 marked.js
- ✨ 支持常见 Markdown 语法

