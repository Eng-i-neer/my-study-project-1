<template>
  <view class="review-card">
    <!-- 卡片信息 -->
    <view class="card-info">
      <view class="article-info">
        <uni-icons type="book" color="#3498db" size="16" />
        <text class="article-title" @click="navigateToArticle">{{ card.article?.title || card.articleTitle || '相关文章' }}</text>
      </view>
      <view class="card-stats" v-if="card.reps > 0">
        <view class="stat">
          <uni-icons type="refresh" color="#7f8c8d" size="12" />
          <text>已复习 {{ card.reps }} 次</text>
        </view>
        <view class="stat">
          <uni-icons type="calendar" color="#7f8c8d" size="12" />
          <text>状态: {{ getStateName(card.state) }}</text>
        </view>
      </view>
    </view>

    <!-- 卡片内容 -->
    <view class="card-content">
      <!-- 问题部分 -->
      <view class="question-section">
        <view class="question-label">
          <uni-icons type="chat" color="#3498db" size="16" />
          <text>请回忆划线句子的中文意思</text>
        </view>
        <view class="context-with-highlight">
          <rich-text :nodes="formatContextWithHighlight(card.context, card.content)"></rich-text>
        </view>
      </view>

      <!-- 答案部分 -->
      <view class="answer-section" v-if="showAnswer">
        <view class="translation-area">
          <view class="translation-label">
            <uni-icons type="chatboxes" color="#27ae60" size="16" />
            <text>参考翻译</text>
          </view>
          <view class="translation-text">
            <rich-text :nodes="formatTranslation(card.answer)"></rich-text>
          </view>
        </view>
      </view>

      <!-- 操作按钮 -->
      <view class="card-actions">
        <button 
          v-if="!showAnswer" 
          class="btn btn-primary show-answer-btn"
          @click="$emit('show-answer')"
        >
          <uni-icons type="eye" color="#fff" size="16" />
          <text>显示答案</text>
        </button>
        
        <view v-else class="rating-buttons">
          <view class="rating-options">
            <button 
              class="btn rating-btn again-btn"
              @click="$emit('rate', 1)"
            >
              <uni-icons type="closeempty" color="#fff" size="16" />
              <view class="rating-content">
                <text class="rating-name">Again</text>
                <text class="rating-desc">完全不记得</text>
              </view>
            </button>
            
            <button 
              class="btn rating-btn hard-btn"
              @click="$emit('rate', 2)"
            >
              <uni-icons type="help" color="#fff" size="16" />
              <view class="rating-content">
                <text class="rating-name">Hard</text>
                <text class="rating-desc">困难，差点忘了</text>
              </view>
            </button>
            
            <button 
              class="btn rating-btn good-btn"
              @click="$emit('rate', 3)"
            >
              <uni-icons type="checkmarkempty" color="#fff" size="16" />
              <view class="rating-content">
                <text class="rating-name">Good</text>
                <text class="rating-desc">良好，想起来了</text>
              </view>
            </button>
            
            <button 
              class="btn rating-btn easy-btn"
              @click="$emit('rate', 4)"
            >
              <uni-icons type="star" color="#fff" size="16" />
              <view class="rating-content">
                <text class="rating-name">Easy</text>
                <text class="rating-desc">简单，毫不费力</text>
              </view>
            </button>
          </view>
          
          <view class="extra-actions">
            <button 
              class="btn btn-text skip-btn"
              @click="$emit('skip')"
            >
              <uni-icons type="forward" color="#7f8c8d" size="16" />
              <text>跳过这张卡片</text>
            </button>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { defineProps, defineEmits } from 'vue'

const props = defineProps({
  card: {
    type: Object,
    required: true
  },
  showAnswer: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['show-answer', 'rate', 'skip'])

// 导航到文章页面
const navigateToArticle = () => {
  const id = props.card?.article?.id || props.card?.articleId
  if (id) {
    uni.navigateTo({ 
      url: `/pages/article/detail?id=${id}` 
    })
  }
}

// 工具方法
const getStateName = (state) => {
  const stateNames = ['新卡片', '学习中', '复习中', '重新学习']
  return stateNames[state] || '未知'
}

const formatContextWithHighlight = (context, content) => {
  if (!context) return '暂无上下文'
  if (!content) return context
  
  // 将目标内容在上下文中高亮显示
  const highlightedContext = context.replace(
    new RegExp(content.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
    `<span style="background-color: rgba(255, 193, 7, 0.3); padding: 2px; border-radius: 3px; border-bottom: 2px solid #ffc107; font-weight: 500;">${content}</span>`
  )
  
  return highlightedContext
}

const formatTranslation = (answer) => {
  if (!answer) return '暂无翻译'
  
  // 检查是否是正在生成状态
  if (answer === '正在生成翻译...') {
    return '<span style="color: #666; font-style: italic;">正在生成翻译...</span>'
  }
  
  // 检查是否是默认的回退答案
  if (answer === '666' || answer === '请自行判断翻译正确性') {
    return '请自行判断翻译正确性'
  }
  
  // 将<mark>标签替换为带有高亮样式的span标签
  const formattedTranslation = answer.replace(
    /<mark>(.*?)<\/mark>/gi,
    '<span style="background-color: rgba(255, 235, 59, 0.4); padding: 3px 6px; border-radius: 4px; border-bottom: 2px solid #ffeb3b; font-weight: 600; color: #1b5e20;">$1</span>'
  )
  
  return formattedTranslation
}
</script>

<style scoped>
.review-card {
  padding: 30px;
  background: white;
}

.card-info {
  margin-bottom: 25px;
  padding-bottom: 20px;
  border-bottom: 1px solid #ecf0f1;
}

.article-info {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  color: #7f8c8d;
  font-size: 14px;
}

.article-title {
  cursor: pointer;
  color: #3498db;
  transition: all 0.2s ease;
  font-weight: 500;
}

.article-title:active {
  color: #2980b9;
}

.card-stats {
  display: flex;
  gap: 20px;
  font-size: 12px;
  color: #95a5a6;
}

.stat {
  display: flex;
  align-items: center;
  gap: 5px;
}

.card-content {
  min-height: 400px;
  display: flex;
  flex-direction: column;
}

.question-section {
  flex: 1;
  margin-bottom: 30px;
}

.question-label {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
  color: #7f8c8d;
  font-size: 14px;
  font-weight: 500;
}

.context-with-highlight {
  font-size: 18px;
  line-height: 1.7;
  color: #2c3e50;
  padding: 25px;
  background: #f8f9fa;
  border-radius: 8px;
  border-left: 4px solid #3498db;
  font-family: 'Georgia', serif;
  letter-spacing: 0.3px;
}

.answer-section {
  margin-bottom: 30px;
  animation: slideDown 0.3s ease-out;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.translation-area {
  margin-bottom: 20px;
}

.translation-label {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  color: #7f8c8d;
  font-size: 14px;
  font-weight: 500;
}

.translation-text {
  padding: 15px;
  background: #e8f5e8;
  border-radius: 6px;
  font-size: 16px;
  line-height: 1.5;
  color: #27ae60;
  font-weight: 500;
}

.card-actions {
  margin-top: auto;
}

.show-answer-btn {
  width: 100%;
  padding: 15px;
  font-size: 16px;
  font-weight: 600;
  justify-content: center;
}

.rating-buttons {
  text-align: center;
}

.rating-options {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: 3px;
  row-gap: 3px;
  justify-items: stretch;
  margin-bottom: 16px;
  padding: 0;
}

.rating-btn {
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  padding: 8px 18px;
  height: 68px;
  min-height: auto;
  border-radius: 10px;
  transition: all 0.2s ease;
  justify-content: center;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.12);
  border: none;
  font-family: inherit;
}

.rating-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}

.rating-name {
  font-weight: 600;
  font-size: 13px;
  line-height: 1.1;
  letter-spacing: 0.2px;
}

.rating-desc {
  font-size: 10px;
  opacity: 0.9;
  text-align: center;
  line-height: 1.05;
  white-space: nowrap;
  font-weight: 500;
}

.again-btn {
  background: linear-gradient(135deg, #e74c3c 0%, #c0392b 100%);
  color: white;
}

.again-btn:active {
  background: linear-gradient(135deg, #c0392b 0%, #a93226 100%);
  transform: translateY(1px) scale(0.98);
  box-shadow: 0 6px 16px rgba(231, 76, 60, 0.4);
}

.hard-btn {
  background: linear-gradient(135deg, #f39c12 0%, #e67e22 100%);
  color: white;
}

.hard-btn:active {
  background: linear-gradient(135deg, #e67e22 0%, #d68910 100%);
  transform: translateY(1px) scale(0.98);
  box-shadow: 0 6px 16px rgba(243, 156, 18, 0.4);
}

.good-btn {
  background: linear-gradient(135deg, #27ae60 0%, #229954 100%);
  color: white;
}

.good-btn:active {
  background: linear-gradient(135deg, #229954 0%, #1e8449 100%);
  transform: translateY(1px) scale(0.98);
  box-shadow: 0 6px 16px rgba(39, 174, 96, 0.4);
}

.easy-btn {
  background: linear-gradient(135deg, #3498db 0%, #2980b9 100%);
  color: white;
}

.easy-btn:active {
  background: linear-gradient(135deg, #2980b9 0%, #2471a3 100%);
  transform: translateY(1px) scale(0.98);
  box-shadow: 0 6px 16px rgba(52, 152, 219, 0.4);
}

.extra-actions {
  margin-top: 20px;
}

.skip-btn {
  color: #7f8c8d;
  font-size: 14px;
  background: none;
  display: flex;
  align-items: center;
  gap: 8px;
}

.skip-btn:active {
  color: #2c3e50;
}

/* 按钮基础样式 */
.btn {
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  text-decoration: none;
}

.btn-primary {
  background: #3498db;
  color: white;
  padding: 12px 24px;
}

.btn-primary:active {
  background: #2980b9;
  transform: translateY(-1px);
}

.btn-text {
  background: none;
  color: #7f8c8d;
  padding: 8px 16px;
}

.btn-text:active {
  background: #f8f9fa;
  color: #2c3e50;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .review-card {
    padding: 20px;
  }
  
  .card-stats {
    flex-direction: column;
    gap: 8px;
  }
  
  .context-with-highlight {
    font-size: 16px;
    padding: 20px;
  }
  
  .rating-options {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 3px;
    row-gap: 3px;
    justify-items: stretch;
    padding: 0;
  }
  
  .rating-btn {
    width: 100%;
    box-sizing: border-box;
    height: 60px;
    padding: 8px 14px;
  }
  
  .rating-name {
    font-size: 12px;
  }
  
  .rating-desc {
    font-size: 9.5px;
  }
}

@media (max-width: 480px) {
  .rating-options {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    column-gap: 3px;
    row-gap: 3px;
    justify-items: stretch;
    padding: 0;
  }
  
  .rating-btn {
    width: 100%;
    box-sizing: border-box;
    flex-direction: column;
    text-align: center;
    gap: 0;
    height: 56px;
    padding: 6px 10px;
    border-radius: 8px;
  }
  
  .rating-name {
    font-size: 12px;
    font-weight: 600;
  }
  
  .rating-desc {
    font-size: 9px;
    opacity: 0.9;
  }
}

/* 紧凑化：压缩图标与文字之间的垂直间距 */
.rating-btn :deep(.uni-icons) {
  display: block;
  line-height: 1;
  margin: 0;
  padding: 0;
}

/* 压缩文字区自身的行距与外距 */
.rating-content {
  margin-top: 0;
  line-height: 1;
}

.rating-name {
  line-height: 1;
}

.rating-desc {
  line-height: 1;
}
</style>
