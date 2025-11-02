<template>
  <view 
    v-if="visible" 
    class="explanation-popup"
    :style="{ left: position.x + 'px', top: position.y + 'px' }"
  >
    <view class="popup-header">
      <view class="header-left">
        <text class="popup-title">{{ mode === 'chinese' ? 'AI解释' : 'AI Explanation' }}</text>
      </view>
      <view class="header-right">
        <button class="close-btn" @click="$emit('close')">
          <text class="close-icon">✕</text>
        </button>
      </view>
    </view>
    
    <view class="popup-content">
      <view v-if="loading" class="loading">
        <text class="loading-icon">⏳</text>
        <text class="loading-text">正在获取解释...</text>
      </view>
      
      <!-- 流式内容显示 -->
      <view v-else-if="streamingContent" class="streaming-explanation">
        <view class="streaming-content">
          <MarkdownRenderer :content="streamingContent" />
          <text v-if="isStreaming" class="cursor">|</text>
        </view>
      </view>
      
      <!-- 完整解释显示 -->
      <view v-else-if="explanation" class="explanation">
        <view v-if="mode === 'chinese'" class="chinese-explanation">
          <MarkdownRenderer :content="explanation.chinese || explanation" />
          <view v-if="explanation.pronunciation" class="pronunciation">
            <text class="label">发音：</text>
            <text>{{ explanation.pronunciation }}</text>
          </view>
          <view v-if="explanation.partOfSpeech" class="part-of-speech">
            <text class="label">词性：</text>
            <text>{{ explanation.partOfSpeech }}</text>
          </view>
        </view>
        
        <view v-else class="english-explanation">
          <MarkdownRenderer :content="explanation.english || explanation" />
          <view v-if="explanation.pronunciation" class="pronunciation">
            <text class="label">Pronunciation: </text>
            <text>{{ explanation.pronunciation }}</text>
          </view>
          <view v-if="explanation.partOfSpeech" class="part-of-speech">
            <text class="label">Part of Speech: </text>
            <text>{{ explanation.partOfSpeech }}</text>
          </view>
        </view>
      </view>
      
      <!-- 错误状态 -->
      <view v-else-if="error" class="error">
        <text class="error-icon">⚠️</text>
        <text class="error-text">{{ error }}</text>
        <button class="retry-btn" @click="requestExplanation">
          <text>重试</text>
        </button>
      </view>
    </view>
  </view>
</template>

<script>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useUserStore } from '@/stores/user'
import { API_BASE_URL, WS_BASE_URL } from '@/common/config.js'
import MarkdownRenderer from './MarkdownRenderer.vue'

export default {
  name: 'ExplanationPopup',
  components: {
    MarkdownRenderer
  },
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    selectedText: {
      type: String,
      default: ''
    },
    contextText: {
      type: String,
      default: ''
    },
    position: {
      type: Object,
      default: () => ({ x: 0, y: 0 })
    },
    mode: {
      type: String,
      default: 'chinese' // 'chinese' | 'english'
    }
  },
  emits: ['close'],
  setup(props, { emit }) {
    const userStore = useUserStore()
    
    // 响应式数据
    const loading = ref(false)
    const error = ref('')
    const explanation = ref(null)
    const streamingContent = ref('')
    const isStreaming = ref(false)
    
    // 取消请求的句柄
    let requestTask = null
    let socketTask = null // WebSocket连接句柄
    
    // 取消进行中的请求
    const cancelInFlight = () => {
      // 取消uni.request请求
      if (requestTask && requestTask.abort) {
        try {
          requestTask.abort()
          console.log('✂️ 已取消进行中的解释请求')
        } catch (e) {
          console.warn('取消请求失败:', e)
        }
        requestTask = null
      }
      
      // 关闭WebSocket连接
      if (socketTask) {
        try {
          if (typeof socketTask.close === 'function') {
            socketTask.close()
          } else {
            uni.closeSocket()
          }
          console.log('✂️ 已关闭WebSocket连接')
        } catch (e) {
          console.warn('关闭WebSocket失败:', e)
        }
        socketTask = null
      }
      
      loading.value = false
      isStreaming.value = false
    }
    
    // WebSocket流式请求方法
    const streamExplanationWS = (payload, token) => {
      return new Promise((resolve, reject) => {
        try {
          const url = `${WS_BASE_URL}/ws/llm/explain`
          console.log('🔌 尝试WebSocket连接:', url)

          // 发起连接
          try {
            socketTask = uni.connectSocket({
              url,
              header: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
            })
          } catch (e) {
            console.warn('connectSocket 抛错，转用全局事件:', e?.message || e)
          }

          // 连接状态
          let closed = false
          let opened = false
          loading.value = false
          isStreaming.value = true
          streamingContent.value = ''
          error.value = ''

          // 清理函数
          const cleanup = () => {
            try { uni.offSocketOpen?.(onOpen) } catch (_) {}
            try { uni.offSocketMessage?.(onMessage) } catch (_) {}
            try { uni.offSocketError?.(onError) } catch (_) {}
            try { uni.offSocketClose?.(onClose) } catch (_) {}
          }

          // 处理消息
          const onMessage = (evt) => {
            try {
              const msg = JSON.parse((evt?.data ?? evt) || '{}')
              if (msg.type === 'chunk' && msg.content) {
                streamingContent.value += msg.content
              } else if (msg.type === 'done') {
                console.log('✅ WebSocket流式解释获取完成')
                isStreaming.value = false
                if (!closed) {
                  try { socketTask?.close?.() } catch (_) {}
                  try { uni.closeSocket?.() } catch (_) {}
                }
                cleanup()
                socketTask = null
                resolve()
              } else if (msg.type === 'error') {
                console.error('❌ WebSocket服务器错误:', msg.message)
                isStreaming.value = false
                if (!closed) {
                  try { socketTask?.close?.() } catch (_) {}
                  try { uni.closeSocket?.() } catch (_) {}
                }
                cleanup()
                socketTask = null
                reject(new Error(msg.message || 'WebSocket server error'))
              }
            } catch (e) {
              // 忽略非JSON或心跳
            }
          }

          // 连接打开后发送数据
          const doSend = () => {
            try {
              const data = JSON.stringify(payload)
              console.log('🔌 WebSocket连接成功，发送请求数据')
              if (socketTask && typeof socketTask.send === 'function') {
                socketTask.send({ data })
              } else {
                uni.sendSocketMessage({ data })
              }
            } catch (e) {
              reject(new Error('WebSocket send failed'))
            }
          }

          const onOpen = () => {
            opened = true
            doSend()
          }

          const onError = (e) => {
            if (!opened) {
              console.error('❌ WebSocket连接错误:', e)
              isStreaming.value = false
              cleanup()
              socketTask = null
              reject(new Error('WebSocket connect error'))
            } else {
              console.error('❌ WebSocket运行时错误:', e)
            }
          }

          const onClose = () => {
            console.log('🔌 WebSocket连接关闭')
            closed = true
            socketTask = null
          }

          // 事件注册：优先 SocketTask.onX；否则使用全局 uni.onSocketX
          if (socketTask && typeof socketTask.onOpen === 'function') {
            console.log('🔌 使用SocketTask事件API')
            socketTask.onOpen(onOpen)
            socketTask.onMessage(onMessage)
            socketTask.onError(onError)
            socketTask.onClose(onClose)
          } else {
            console.log('🔌 使用全局WebSocket事件API')
            // 先移除可能存在的旧监听器
            try { uni.offSocketOpen?.(onOpen) } catch (_) {}
            try { uni.offSocketMessage?.(onMessage) } catch (_) {}
            try { uni.offSocketError?.(onError) } catch (_) {}
            try { uni.offSocketClose?.(onClose) } catch (_) {}
            
            // 添加新监听器
            uni.onSocketOpen(onOpen)
            uni.onSocketMessage(onMessage)
            uni.onSocketError(onError)
            uni.onSocketClose(onClose)
          }

          // 连接超时兜底（防止一直卡住）
          setTimeout(() => {
            if (!opened && isStreaming.value) {
              console.warn('⏰ WebSocket连接超时')
              try { socketTask?.close?.() } catch (_) {}
              try { uni.closeSocket?.() } catch (_) {}
              cleanup()
              isStreaming.value = false
              socketTask = null
              reject(new Error('WebSocket open timeout'))
            }
          }, 5000)
        } catch (e) {
          console.error('❌ WebSocket初始化失败:', e)
          isStreaming.value = false
          socketTask = null
          reject(e)
        }
      })
    }
    
    // 请求解释
    const requestExplanation = async () => {
      if (!props.selectedText.trim() || !props.contextText.trim()) return
      
      // 取消之前的请求
      cancelInFlight()
      
      loading.value = true
      error.value = ''
      explanation.value = null
      streamingContent.value = ''
      isStreaming.value = false
      
      const payload = {
        selectedText: props.selectedText,
        contextText: props.contextText,
        mode: props.mode
      }
      const token = uni.getStorageSync('auth_token')

      // 优先使用WebSocket流式请求
      try {
        console.log('🔌 使用WebSocket流式请求...')
        await streamExplanationWS(payload, token)
        loading.value = false
        if (!streamingContent.value.trim()) {
          explanation.value = { [props.mode]: '暂无解释' }
        }
        return
      } catch (e) {
        console.log('⚠️ WebSocket流式失败，回退到一次性请求', e?.message || e)
      }

      // 回退：一次性请求
      try {
        console.log('📡 使用一次性请求获取解释...')
        const res = await new Promise((resolve, reject) => {
          requestTask = uni.request({
            url: `${API_BASE_URL}/llm/explain_once`,
            method: 'POST',
            header: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            data: payload,
            success: resolve,
            fail: reject
          })
        })
        loading.value = false
        requestTask = null
        const text = res?.data?.data || res?.data || '暂无解释'
        explanation.value = props.mode === 'chinese' ? { chinese: text } : { english: text }
      } catch (e) {
        loading.value = false
        requestTask = null
        error.value = '获取解释失败，请重试'
        console.error('❌ 一次性请求也失败:', e)
      }
    }
    
    // 可见性变化时立即触发解释请求或取消请求
    watch(() => props.visible, (vis) => {
      if (vis && props.selectedText && props.contextText) {
        // 立即请求解释，不延迟
        requestExplanation()
      } else if (!vis) {
        // 弹窗关闭时，取消进行中的请求
        cancelInFlight()
      }
    }, { immediate: true })
    
    // 挂载时兜底触发（防止 watch 未触发的情况）
    onMounted(() => {
      if (props.visible && props.selectedText && props.contextText) {
        requestExplanation()
      }
    })
    
    // 组件卸载时取消请求
    onBeforeUnmount(() => {
      cancelInFlight()
    })
    
    return {
      loading,
      error,
      explanation,
      streamingContent,
      isStreaming,
      requestExplanation
    }
  }
}
</script>

<style scoped>
.explanation-popup {
  position: absolute;
  background: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  min-width: 300px;
  max-width: 400px;
  z-index: 10001; /* 比气泡菜单的 z-index: 10000 更高 */
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #eee;
  background-color: #f8f9fa;
  border-radius: 8px 8px 0 0;
}

.header-left {
  flex: 1;
  display: flex;
  align-items: center;
  min-width: 0;
}

.header-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  margin-left: 12px;
}

.popup-title {
  font-size: 1.1em;
  font-weight: 600;
  color: #007aff;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.close-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  color: #666;
  transition: all 0.2s ease;
  flex-shrink: 0;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.1em;
}

.close-btn:hover {
  background-color: #e9ecef;
  color: #333;
}

.close-icon {
  font-size: 18px;
  line-height: 1;
}

.popup-content {
  padding: 16px;
  max-height: 300px;
  overflow-y: auto;
}

.loading {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #666;
  justify-content: center;
  padding: 20px 0;
}

.loading-icon {
  font-size: 16px;
  color: #007aff;
}

.loading-text {
  font-size: 14px;
}

.streaming-explanation {
  position: relative;
  min-height: 60px;
}

.streaming-content {
  position: relative;
  line-height: 1.5;
}

.cursor {
  display: inline-block;
  width: 2px;
  background-color: #007aff;
  color: transparent;
  animation: blink 1s infinite;
  margin-left: 1px;
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

.explanation {
  line-height: 1.5;
}

.markdown-content {
  margin-bottom: 12px;
  line-height: 1.6;
  color: #333;
}

/* Markdown 标题样式 */
.markdown-content :deep(h1),
.markdown-content :deep(h2),
.markdown-content :deep(h3),
.markdown-content :deep(h4),
.markdown-content :deep(h5),
.markdown-content :deep(h6) {
  color: #007aff;
  margin: 1em 0 0.5em 0;
  font-weight: 600;
  line-height: 1.3;
}

.markdown-content :deep(h1) { font-size: 1.4em; }
.markdown-content :deep(h2) { font-size: 1.3em; }
.markdown-content :deep(h3) { font-size: 1.2em; }
.markdown-content :deep(h4) { font-size: 1.1em; }

/* Markdown 文本样式 */
.markdown-content :deep(strong) {
  font-weight: 600;
  color: #222;
}

.markdown-content :deep(em) {
  font-style: italic;
  color: #555;
}

.markdown-content :deep(code) {
  background-color: #f5f5f5;
  padding: 2px 4px;
  border-radius: 3px;
  font-family: 'Courier New', 'Monaco', 'Menlo', monospace;
  font-size: 0.9em;
  color: #d63384;
}

.markdown-content :deep(pre) {
  background-color: #f8f9fa;
  padding: 1em;
  border-radius: 4px;
  overflow-x: auto;
  border-left: 3px solid #007aff;
  margin: 1em 0;
}

.markdown-content :deep(pre code) {
  background: none;
  padding: 0;
  color: inherit;
}

.markdown-content :deep(p) {
  margin: 0.8em 0;
}

.markdown-content :deep(ul),
.markdown-content :deep(ol) {
  margin: 0.8em 0;
  padding-left: 0.5em;
  list-style-position: inside;
}

.markdown-content :deep(li) {
  margin: 0.3em 0;
}

.markdown-content :deep(a) {
  color: #007aff;
  text-decoration: none;
}

.markdown-content :deep(a:hover) {
  text-decoration: underline;
}

.markdown-content :deep(blockquote) {
  border-left: 3px solid #007aff;
  margin: 1em 0;
  padding: 0.5em 1em;
  background-color: #f8f9fa;
  color: #666;
  font-style: italic;
}

/* 流式内容中的 Markdown 样式 */
.streaming-content .markdown-content {
  display: inline;
}

.streaming-content .markdown-content :deep(p) {
  display: inline;
  margin: 0;
}

.streaming-content .markdown-content :deep(ul),
.streaming-content .markdown-content :deep(ol) {
  display: block;
}

.pronunciation,
.part-of-speech {
  margin: 8px 0;
  padding: 8px 12px;
  background: #f8f9fa;
  border-radius: 4px;
  font-size: 0.9em;
  color: #666;
}

.label {
  font-weight: 600;
  color: #333;
}

/* 中文和英文解释的字体优化 */
.chinese-explanation {
  font-family: 'PingFang SC', 'Microsoft YaHei', '微软雅黑', 'Hiragino Sans GB', SimSun, '宋体', sans-serif;
}

.english-explanation {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.error {
  text-align: center;
  padding: 20px;
  color: #dc3545;
}

.no-explanation {
  text-align: center;
  color: #666;
  padding: 20px 0;
}

.no-explanation text {
  display: block;
}

.error-icon {
  font-size: 24px;
  margin-bottom: 8px;
  display: block;
}

.error-text {
  margin-bottom: 12px;
  font-size: 14px;
  display: block;
}

.retry-btn {
  padding: 8px 16px;
  background: #007aff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: background 0.2s ease;
}

.retry-btn:hover {
  background: #0051a8;
}

/* 移动端优化 */
/* #ifndef H5 */
.explanation-popup {
  min-width: 280px;
  max-width: 350px;
}

.popup-content {
  max-height: 250px;
}

.markdown-content {
  font-size: 0.85em;
}
/* #endif */

/* H5响应式设计 */
/* #ifdef H5 */
@media (max-width: 768px) {
  .explanation-popup {
    min-width: 280px;
    max-width: 350px;
  }
  
  .popup-content {
    max-height: 250px;
  }
  
  .markdown-content {
    font-size: 0.85em;
  }
}

@media (max-width: 480px) {
  .explanation-popup {
    min-width: 260px;
    max-width: 90vw;
  }
  
  .popup-header {
    padding: 10px 14px;
  }
  
  .popup-title {
    font-size: 1em;
  }
  
  .close-icon {
    font-size: 16px;
  }
  
  .markdown-content {
    font-size: 0.8em;
  }
}
/* #endif */
</style>
