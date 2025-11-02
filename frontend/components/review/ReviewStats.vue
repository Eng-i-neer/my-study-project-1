<template>
  <view class="review-stats">
    <!-- 加载状态 -->
    <view v-if="loading" class="loading-container">
      <view class="loading-spinner">
        <uni-icons type="spinner-cycle" color="#3498db" size="32" />
      </view>
      <text>加载统计数据中...</text>
    </view>
    
    <view v-else class="stats-grid">
      <!-- 总体统计 -->
      <view class="stat-card total-stats">
        <view class="stat-header">
          <uni-icons type="pie" color="#3498db" size="18" />
          <text class="stat-title">总体统计</text>
        </view>
        <view class="stat-content">
          <view class="stat-row">
            <text class="stat-label">总卡片数</text>
            <text class="stat-value">{{ stats?.totalCards || 0 }}</text>
          </view>
          <view class="stat-row">
            <text class="stat-label">今日到期</text>
            <text class="stat-value">{{ stats?.todayInitialDueCards || stats?.todayDueCards || 0 }}</text>
          </view>
          <view class="stat-row">
            <text class="stat-label">今日已复习</text>
            <text class="stat-value">{{ stats?.todayReviewedUniqueCards || stats?.todayReviewedCards || 0 }}</text>
          </view>
          <view class="stat-row">
            <text class="stat-label">完成率</text>
            <text class="stat-value highlight">{{ stats?.completionRate || 0 }}%</text>
          </view>
        </view>
      </view>

      <!-- 卡片状态分布 -->
      <view class="stat-card state-stats">
        <view class="stat-header">
          <uni-icons type="list" color="#3498db" size="18" />
          <text class="stat-title">卡片状态分布</text>
        </view>
        <view class="stat-content">
          <view class="state-distribution">
            <view 
              v-for="(count, state) in stats?.stateStats || {}" 
              :key="state"
              class="state-item"
              :class="getStateClass(state)"
            >
              <view class="state-info">
                <text class="state-name">{{ getStateName(state) }}</text>
                <text class="state-count">{{ count }}</text>
              </view>
              <view class="state-bar">
                <view 
                  class="state-fill"
                  :style="{ width: getStatePercentage(count) + '%' }"
                ></view>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- 最近活动 -->
      <view class="stat-card activity-stats">
        <view class="stat-header">
          <uni-icons type="calendar" color="#3498db" size="18" />
          <text class="stat-title">最近7天活动</text>
        </view>
        <view class="stat-content">
          <view v-if="stats?.recentActivity && stats.recentActivity.length > 0" class="activity-chart">
            <view 
              v-for="day in stats.recentActivity" 
              :key="day.date"
              class="activity-day"
            >
              <view class="day-bar">
                <view 
                  class="day-fill"
                  :style="{ height: getDayBarHeight(day.count) + '%' }"
                ></view>
              </view>
              <view class="day-info">
                <text class="day-date">{{ formatDate(day.date) }}</text>
                <text class="day-count">{{ day.count }}</text>
              </view>
            </view>
          </view>
          <view v-else class="no-activity">
            <uni-icons type="calendar" color="#bdc3c7" size="48" />
            <text>最近7天暂无复习记录</text>
          </view>
        </view>
      </view>

      <!-- 学习建议 -->
      <view class="stat-card recommendations">
        <view class="stat-header">
          <uni-icons type="lightbulb" color="#3498db" size="18" />
          <text class="stat-title">学习建议</text>
        </view>
        <view class="stat-content">
          <view class="recommendation-list">
            <view 
              v-for="recommendation in getRecommendations()" 
              :key="recommendation.id"
              class="recommendation-item"
              :class="recommendation.type"
            >
              <uni-icons :type="recommendation.iconType" :color="recommendation.iconColor" size="16" />
              <text>{{ recommendation.text }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { useReviewStore } from '@/stores/review.js'
import { storeToRefs } from 'pinia'

const reviewStore = useReviewStore()
const { stats, loading } = storeToRefs(reviewStore)

// 计算属性
const maxRecentActivity = computed(() => {
  if (!stats.value?.recentActivity || stats.value.recentActivity.length === 0) return 1
  return Math.max(...stats.value.recentActivity.map(day => day.count))
})

// 工具方法
const getStateName = (state) => {
  const stateNames = {
    'New': '新卡片',
    'Learning': '学习中',
    'Review': '复习中',
    'Relearning': '重新学习'
  }
  return stateNames[state] || state
}

const getStateClass = (state) => {
  const stateClasses = {
    'New': 'state-new',
    'Learning': 'state-learning',
    'Review': 'state-review',
    'Relearning': 'state-relearning'
  }
  return stateClasses[state] || ''
}

const getStatePercentage = (count) => {
  const total = stats.value?.totalCards || 0
  if (total === 0) return 0
  return Math.round((count / total) * 100)
}

const getDayBarHeight = (count) => {
  if (maxRecentActivity.value === 0) return 0
  return Math.max((count / maxRecentActivity.value) * 100, 5) // 最小5%高度
}

const formatDate = (dateString) => {
  const date = new Date(dateString)
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${month}/${day}`
}

const getRecommendations = () => {
  const recommendations = []
  const statsData = stats.value

  if (!statsData) return recommendations

  // 基于统计数据生成建议
  if (statsData.completionRate < 50) {
    recommendations.push({
      id: 'completion',
      type: 'warning',
      iconType: 'info',
      iconColor: '#f39c12',
      text: '今日完成率较低，建议继续复习'
    })
  } else if (statsData.completionRate >= 100) {
    recommendations.push({
      id: 'completed',
      type: 'success',
      iconType: 'checkmarkempty',
      iconColor: '#27ae60',
      text: '今日任务已完成，表现优秀！'
    })
  }

  if (statsData.stateStats && statsData.stateStats.New > 10) {
    recommendations.push({
      id: 'new-cards',
      type: 'info',
      iconType: 'plus',
      iconColor: '#3498db',
      text: `有 ${statsData.stateStats.New} 个新卡片等待学习`
    })
  }

  if (statsData.stateStats && statsData.stateStats.Relearning > 0) {
    recommendations.push({
      id: 'relearning',
      type: 'warning',
      iconType: 'refresh',
      iconColor: '#f39c12',
      text: `有 ${statsData.stateStats.Relearning} 个卡片需要重新学习`
    })
  }

  // 默认建议
  if (recommendations.length === 0) {
    recommendations.push({
      id: 'keep-going',
      type: 'info',
      iconType: 'hand-thumbsup',
      iconColor: '#3498db',
      text: '保持良好的学习节奏！'
    })
  }

  return recommendations
}
</script>

<style scoped>
.review-stats {
  max-height: 70vh;
  overflow-y: auto;
}

.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 20px;
}

.stat-card {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  border: 1px solid #ecf0f1;
}

.stat-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 15px;
  padding-bottom: 10px;
  border-bottom: 1px solid #ecf0f1;
}

.stat-title {
  margin: 0;
  color: #2c3e50;
  font-size: 16px;
  font-weight: 600;
}

.stat-content {
  color: #2c3e50;
}

/* 总体统计 */
.stat-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  padding: 8px 0;
}

.stat-row:not(:last-child) {
  border-bottom: 1px solid #f8f9fa;
}

.stat-label {
  font-size: 14px;
  color: #7f8c8d;
}

.stat-value {
  font-weight: 600;
  font-size: 16px;
}

.stat-value.highlight {
  color: #27ae60;
}

/* 状态分布 */
.state-distribution {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.state-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.state-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
}

.state-name {
  color: #7f8c8d;
}

.state-count {
  font-weight: 600;
}

.state-bar {
  height: 6px;
  background: #ecf0f1;
  border-radius: 3px;
  overflow: hidden;
}

.state-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.3s ease;
}

.state-new .state-fill {
  background: #95a5a6;
}

.state-learning .state-fill {
  background: #f39c12;
}

.state-review .state-fill {
  background: #27ae60;
}

.state-relearning .state-fill {
  background: #e74c3c;
}

/* 活动图表 */
.activity-chart {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 8px;
  height: 100px;
  margin-bottom: 10px;
}

.activity-day {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.day-bar {
  flex: 1;
  width: 100%;
  background: #ecf0f1;
  border-radius: 2px;
  position: relative;
  min-height: 20px;
}

.day-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(to top, #3498db, #5dade2);
  border-radius: 2px;
  transition: height 0.3s ease;
}

.day-info {
  text-align: center;
  font-size: 11px;
}

.day-date {
  color: #7f8c8d;
}

.day-count {
  color: #2c3e50;
  font-weight: 600;
}

.no-activity {
  text-align: center;
  color: #95a5a6;
  padding: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

/* 建议 */
.recommendation-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.recommendation-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 6px;
  font-size: 14px;
}

.recommendation-item.success {
  background: #d5f4e6;
  color: #27ae60;
}

.recommendation-item.warning {
  background: #ffeaa7;
  color: #f39c12;
}

.recommendation-item.info {
  background: #dff9fb;
  color: #3498db;
}

/* 加载状态 */
.loading-container {
  text-align: center;
  padding: 60px 20px;
  color: #7f8c8d;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: 1fr;
    gap: 15px;
  }
  
  .stat-card {
    padding: 15px;
  }
  
  .activity-chart {
    height: 80px;
    gap: 4px;
  }
  
  .day-info {
    font-size: 10px;
  }
  
  .recommendation-item {
    padding: 8px;
    font-size: 13px;
  }
}

@media (max-width: 480px) {
  .stat-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  
  .activity-chart {
    height: 60px;
  }
  
  .day-info {
    display: none;
  }
}
</style>
