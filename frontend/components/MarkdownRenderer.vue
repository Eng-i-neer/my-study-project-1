<template>
  <view class="markdown-renderer">
    <rich-text 
      v-if="computedNodes.length > 0" 
      :nodes="computedNodes" 
      class="markdown-content"
    ></rich-text>
    <view v-else class="empty-content">
      <text class="empty-text">{{ emptyText }}</text>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { markdownToNodes } from '@/common/markdown-utils.js'

/**
 * Markdown 渲染器组件
 * 支持流式输出、实时更新
 * 使用 rich-text 组件，适配 uni-app App/Harmony 环境
 */

const props = defineProps({
  // Markdown 内容（支持流式更新）
  content: {
    type: String,
    default: ''
  },
  // 空内容时显示的文本
  emptyText: {
    type: String,
    default: '暂无内容'
  },
  // 是否启用简化模式（仅基础语法，性能更好）
  simple: {
    type: Boolean,
    default: false
  }
})

// 计算 rich-text 的 nodes
// 当 content 变化时自动重新计算（支持流式）
const computedNodes = computed(() => {
  if (!props.content) return []
  
  try {
    return markdownToNodes(props.content)
  } catch (error) {
    console.error('Markdown rendering error:', error)
    // 降级处理：返回纯文本
    return [{
      type: 'text',
      text: props.content
    }]
  }
})
</script>

<style scoped>
.markdown-renderer {
  width: 100%;
  word-wrap: break-word;
  word-break: break-word;
}

.markdown-content {
  width: 100%;
  line-height: 1.6;
  font-size: 28rpx;
  color: #333;
}

/* rich-text 内部样式（通过全局样式影响） */
/* 注意：rich-text 组件内部样式需要通过 nodes 的 attrs.style 设置 */

.empty-content {
  padding: 20rpx;
  text-align: center;
}

.empty-text {
  color: #999;
  font-size: 24rpx;
}
</style>

<style>
/* 全局样式：影响 rich-text 渲染的内容 */
/* 注意：这些样式可能在某些平台上不生效，优先在 markdown-utils.js 中通过内联样式设置 */

/* 标题 */
.markdown-content h1 {
  font-size: 40rpx;
  font-weight: bold;
  margin: 20rpx 0;
  line-height: 1.4;
}

.markdown-content h2 {
  font-size: 36rpx;
  font-weight: bold;
  margin: 18rpx 0;
  line-height: 1.4;
}

.markdown-content h3 {
  font-size: 32rpx;
  font-weight: bold;
  margin: 16rpx 0;
  line-height: 1.4;
}

/* 代码 */
.markdown-content code {
  background-color: #f5f5f5;
  padding: 2rpx 8rpx;
  border-radius: 4rpx;
  font-family: 'Courier New', Courier, monospace;
  font-size: 24rpx;
  color: #e83e8c;
}

.markdown-content pre {
  background-color: #f5f5f5;
  padding: 20rpx;
  border-radius: 8rpx;
  overflow-x: auto;
  margin: 16rpx 0;
}

.markdown-content pre code {
  background-color: transparent;
  padding: 0;
  color: #333;
}

/* 引用 */
.markdown-content blockquote {
  border-left: 6rpx solid #ddd;
  padding-left: 20rpx;
  margin: 16rpx 0;
  color: #666;
  font-style: italic;
}

/* 列表 */
.markdown-content ul,
.markdown-content ol {
  margin: 16rpx 0;
  padding-left: 40rpx;
}

.markdown-content li {
  margin: 8rpx 0;
  line-height: 1.6;
}

/* 链接 */
.markdown-content a {
  color: #007aff;
  text-decoration: underline;
}

/* 图片 */
.markdown-content img {
  max-width: 100%;
  height: auto;
  margin: 16rpx 0;
  border-radius: 8rpx;
}

/* 水平线 */
.markdown-content hr {
  border: none;
  border-top: 2rpx solid #ddd;
  margin: 24rpx 0;
}

/* 段落 */
.markdown-content p {
  margin: 12rpx 0;
  line-height: 1.6;
}

/* 强调 */
.markdown-content strong {
  font-weight: bold;
}

.markdown-content em {
  font-style: italic;
}

.markdown-content del {
  text-decoration: line-through;
  color: #999;
}
</style>

