<template>
  <view class="upcoming-cards">
    <view v-if="upcoming && Object.keys(upcoming.cardsByDate).length > 0" class="upcoming-content">
      <view class="upcoming-summary">
        <view class="summary-stat">
          <uni-icons type="calendar" color="#3498db" size="16" />
          <text>接下来 {{ upcoming.dateRange?.from ? getDaysRange() : 7 }} 天</text>
        </view>
        <view class="summary-stat">
          <uni-icons type="list" color="#3498db" size="16" />
          <text>共 {{ upcoming.totalCount }} 张卡片</text>
        </view>
      </view>

      <view class="timeline">
        <view 
          v-for="(cards, date) in upcoming.cardsByDate" 
          :key="date"
          class="timeline-day"
        >
          <view class="day-header">
            <view class="day-info">
              <text class="day-date">{{ formatDate(date) }}</text>
              <text class="day-label">{{ getDayLabel(date) }}</text>
            </view>
            <view class="day-count">
              <text class="count-badge">{{ cards.length }}</text>
            </view>
          </view>
          
          <view class="day-cards">
            <view 
              v-for="card in cards.slice(0, showAllCards[date] ? cards.length : 3)" 
              :key="card.id"
              class="upcoming-card"
            >
              <view class="card-content-preview">
                {{ card.content }}
              </view>
              <view class="card-meta">
                <text class="article-title">{{ card.articleTitle }}</text>
                <view class="card-badges">
                  <text class="state-badge" :class="getStateClass(card.state)">
                    {{ getStateName(card.state) }}
                  </text>
                  <text class="reps-badge" v-if="card.reps > 0">
                    {{ card.reps }}次
                  </text>
                </view>
              </view>
            </view>
            
            <view v-if="cards.length > 3" class="show-more">
              <button 
                class="btn btn-text show-more-btn"
                @click="toggleShowAll(date)"
              >
                <template v-if="showAllCards[date]">
                  <uni-icons type="up" color="#7f8c8d" size="12" />
                  <text>收起</text>
                </template>
                <template v-else>
                  <uni-icons type="down" color="#7f8c8d" size="12" />
                  <text>查看更多 ({{ cards.length - 3 }} 张)</text>
                </template>
              </button>
            </view>
          </view>
        </view>
      </view>

      <view class="upcoming-actions" v-if="false">
        <view class="action-info">
          <uni-icons type="info" color="#3498db" size="16" />
          <text>提前复习可以加强记忆效果</text>
        </view>
        <button class="btn btn-primary" @click="$emit('start-review')">
          <uni-icons type="forward" color="#fff" size="16" />
          <text>开始复习</text>
        </button>
      </view>
    </view>

    <view v-else class="no-upcoming">
      <view class="no-upcoming-icon">
        <uni-icons type="calendar" color="#bdc3c7" size="48" />
      </view>
      <text class="h4">暂无即将到期的卡片</text>
      <text class="p">最近7天内没有需要复习的卡片</text>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, defineProps, defineEmits } from 'vue'

const props = defineProps({
  upcoming: {
    type: Object,
    default: () => null
  }
})

const emit = defineEmits(['start-review'])

// 响应式数据
const showAllCards = reactive({})

// 工具方法
const getDaysRange = () => {
  if (!props.upcoming?.dateRange) return 7
  const from = new Date(props.upcoming.dateRange.from)
  const to = new Date(props.upcoming.dateRange.to)
  return Math.ceil((to - from) / (1000 * 60 * 60 * 24))
}

const formatDate = (dateString) => {
  const date = new Date(dateString)
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  
  const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const tomorrowDate = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate())
  
  if (targetDate.getTime() === todayDate.getTime()) {
    return '今天'
  } else if (targetDate.getTime() === tomorrowDate.getTime()) {
    return '明天'
  } else {
    return `${date.getMonth() + 1}月${date.getDate()}日`
  }
}

const getDayLabel = (dateString) => {
  const date = new Date(dateString)
  const today = new Date()
  const diffTime = date - today
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  
  if (diffDays === 0) return '今天'
  if (diffDays === 1) return '明天'
  if (diffDays > 1) return `${diffDays}天后`
  return '已到期'
}

const getStateName = (state) => {
  const stateNames = ['新', '学习', '复习', '重学']
  return stateNames[state] || '未知'
}

const getStateClass = (state) => {
  const stateClasses = ['state-new', 'state-learning', 'state-review', 'state-relearning']
  return stateClasses[state] || ''
}

const toggleShowAll = (date) => {
  showAllCards[date] = !showAllCards[date]
}
</script>

<style scoped>
.upcoming-cards {
  max-height: 60vh;
  overflow-y: auto;
}

.upcoming-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.upcoming-summary {
  display: flex;
  gap: 30px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 8px;
  justify-content: center;
}

.summary-stat {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #2c3e50;
  font-size: 14px;
  font-weight: 500;
}

.timeline {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.timeline-day {
  border: 1px solid #ecf0f1;
  border-radius: 8px;
  overflow: hidden;
}

.day-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 20px;
  background: #f8f9fa;
  border-bottom: 1px solid #ecf0f1;
}

.day-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.day-date {
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

.day-label {
  font-size: 12px;
  color: #7f8c8d;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.day-count {
  display: flex;
  align-items: center;
}

.count-badge {
  background: #3498db;
  color: white;
  padding: 4px 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  min-width: 24px;
  text-align: center;
}

.day-cards {
  padding: 15px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upcoming-card {
  padding: 12px;
  background: #fafbfc;
  border: 1px solid #e1e8ed;
  border-radius: 6px;
  transition: all 0.2s ease;
}

.upcoming-card:active {
  background: #f1f3f4;
  border-color: #3498db;
}

.card-content-preview {
  font-size: 14px;
  line-height: 1.4;
  color: #2c3e50;
  margin-bottom: 8px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.article-title {
  font-size: 12px;
  color: #7f8c8d;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-badges {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.state-badge, .reps-badge {
  padding: 2px 6px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.state-badge.state-new {
  background: #95a5a6;
  color: white;
}

.state-badge.state-learning {
  background: #f39c12;
  color: white;
}

.state-badge.state-review {
  background: #27ae60;
  color: white;
}

.state-badge.state-relearning {
  background: #e74c3c;
  color: white;
}

.reps-badge {
  background: #ddd;
  color: #666;
}

.show-more {
  text-align: center;
  margin-top: 8px;
}

.show-more-btn {
  font-size: 12px;
  color: #7f8c8d;
  padding: 6px 12px;
  background: none;
  display: flex;
  align-items: center;
  gap: 4px;
}

.show-more-btn:active {
  color: #3498db;
  background: #f8f9fa;
}

.upcoming-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 8px;
}

.action-info {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #7f8c8d;
  font-size: 13px;
}

.no-upcoming {
  text-align: center;
  padding: 40px 20px;
  color: #7f8c8d;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
}

.no-upcoming .h4 {
  margin: 0;
  font-size: 18px;
  color: #2c3e50;
  font-weight: 600;
}

.no-upcoming .p {
  margin: 0;
  font-size: 14px;
}

/* 按钮样式 */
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
  padding: 10px 16px;
}

.btn-primary {
  background: #3498db;
  color: white;
}

.btn-primary:active {
  background: #2980b9;
  transform: translateY(-1px);
}

.btn-text {
  background: none;
  color: #7f8c8d;
  padding: 6px 12px;
}

.btn-text:active {
  background: #f8f9fa;
  color: #2c3e50;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .upcoming-summary {
    flex-direction: column;
    gap: 15px;
    text-align: center;
  }
  
  .day-header {
    padding: 12px 15px;
  }
  
  .day-cards {
    padding: 12px 15px;
  }
  
  .upcoming-card {
    padding: 10px;
  }
  
  .card-meta {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  
  .upcoming-actions {
    flex-direction: column;
    gap: 12px;
    text-align: center;
  }
}

@media (max-width: 480px) {
  .day-info {
    gap: 1px;
  }
  
  .day-date {
    font-size: 14px;
  }
  
  .day-label {
    font-size: 11px;
  }
  
  .card-content-preview {
    font-size: 13px;
    -webkit-line-clamp: 3;
  }
  
  .article-title {
    font-size: 11px;
  }
}
</style>
