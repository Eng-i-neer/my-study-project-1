<template>
  <view class="review-view">
    <!-- 顶部导航和统计 -->
    <view
      class="review-header"
      v-show="reviewCards.length === 0 || currentCardIndex >= reviewCards.length"
    >
      <view class="review-stats">
        <view class="stat-item">
          <uni-icons type="calendar" color="#3498db" size="24" />
          <text class="stat-label">今日复习</text>
          <text class="stat-value">{{ reviewedToday }}/{{ totalToday }}</text>
        </view>
        <view class="stat-item">
          <uni-icons type="checkmarkempty" color="#3498db" size="24" />
          <text class="stat-label">完成率</text>
          <text class="stat-value">{{ completionRate }}%</text>
        </view>
        <view class="stat-item">
          <uni-icons type="fire" color="#3498db" size="24" />
          <text class="stat-label">连续天数</text>
          <text class="stat-value">{{ streakDays }}天</text>
        </view>
      </view>

      <view class="review-controls">
        <button class="btn btn-secondary" @click="loadTodayCards" :disabled="loading">
          <uni-icons type="refresh" color="#fff" size="18" />
          刷新
        </button>
        <button class="btn btn-info" @click="openStatsModal">
          <uni-icons type="bars" color="#fff" size="18" />
          统计
        </button>
      </view>
    </view>

    <!-- 主要内容区域 -->
    <view class="review-content" v-if="!loading">
      <!-- 没有卡片需要复习 -->
      <view v-if="reviewCards.length === 0" class="no-cards">
        <view class="no-cards-icon">
          <uni-icons type="checkmarkempty" color="#27ae60" size="64" />
        </view>
        <text class="h3">今日复习完成！</text>
        <text class="p">恭喜你完成了今天的所有复习任务</text>
        <button class="btn btn-primary" @click="checkUpcoming">查看即将到期的卡片</button>
      </view>

      <!-- 复习卡片 -->
      <view v-else-if="currentCardIndex < reviewCards.length" class="review-card-container">
        <view class="progress-bar">
          <view 
            class="progress-fill" 
            :style="{ width: `${(currentCardIndex / reviewCards.length) * 100}%` }" 
          />
        </view>

        <view class="card-counter">卡片 {{ currentCardIndex + 1 }} / {{ reviewCards.length }}</view>

        <ReviewCard
          :card="currentCard"
          :show-answer="showAnswer"
          @show-answer="showAnswer = true"
          @rate="handleRating"
          @skip="skipCard"
        />
      </view>

      <!-- 复习完成 -->
      <view v-else class="review-complete">
        <view class="complete-icon">
          <uni-icons type="trophy" color="#f1c40f" size="64" />
        </view>
        <text class="h3">复习完成！</text>
        <text class="p">你已经完成了今天的所有{{ reviewCards.length }}张卡片</text>

        <view class="session-stats">
          <view class="session-stat">
            <text class="stat-label">用时</text>
            <text class="stat-value">{{ formatTime(sessionTime) }}</text>
          </view>
          <view class="session-stat">
            <text class="stat-label">平均评级</text>
            <text class="stat-value">{{ averageRating.toFixed(1) }}</text>
          </view>
          <view class="session-stat">
            <text class="stat-label">正确率</text>
            <text class="stat-value">{{ correctRate }}%</text>
          </view>
        </view>

        <view class="complete-actions">
          <button class="btn btn-primary" @click="resetReview">再次复习</button>
          <button class="btn btn-secondary" @click="goHome">返回首页</button>
        </view>
      </view>
    </view>

    <!-- 加载状态 -->
    <view v-else class="loading-container">
      <view class="loading-spinner">
        <uni-icons type="spinner-cycle" color="#3498db" size="48" />
      </view>
      <text>加载复习卡片中...</text>
    </view>

    <!-- 统计弹窗 -->
    <view v-if="showStats" class="modal-overlay" @click="showStats = false">
      <view class="modal-content" @click.stop>
        <view class="modal-header">
          <text>复习统计</text>
          <button class="modal-close" @click="showStats = false">
            <uni-icons type="closeempty" size="20" />
          </button>
        </view>
        <view class="modal-body">
          <ReviewStats />
        </view>
      </view>
    </view>

    <!-- 即将到期卡片弹窗 -->
    <view v-if="showUpcoming" class="modal-overlay" @click="showUpcoming = false">
      <view class="modal-content" @click.stop>
        <view class="modal-header">
          <text>即将到期的卡片</text>
          <button class="modal-close" @click="showUpcoming = false">
            <uni-icons type="closeempty" size="20" />
          </button>
        </view>
        <view class="modal-body">
          <UpcomingCards :upcoming="upcomingCards" @start-review="loadTodayCards" />
        </view>
      </view>
    </view>

    <!-- 用户登录状态 -->
    <UserStatus />
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user.js'
import { useReviewStore } from '@/stores/review.js'
import api from '@/common/api.js'

// 组件
import ReviewCard from '@/components/review/ReviewCard.vue'
import ReviewStats from '@/components/review/ReviewStats.vue'
import UpcomingCards from '@/components/review/UpcomingCards.vue'
import UserStatus from '@/components/UserStatus.vue'

const userStore = useUserStore()
const reviewStore = useReviewStore()
const { totalToday, reviewedToday, completionRate, streakDays } = storeToRefs(reviewStore)

// 响应式数据
const loading = ref(true)
const reviewCards = ref([])
const currentCardIndex = ref(0)
const showAnswer = ref(false)
const showStats = ref(false)
const showUpcoming = ref(false)
const upcomingCards = ref(null)

// 会话统计
const sessionStartTime = ref(Date.now())
const sessionRatings = ref([])
const sessionReviewedCardIds = ref(new Set())
const initialCardsCount = ref(0)
const cardStartTime = ref(Date.now())

// 计算属性
const currentCard = computed(() => {
  if (currentCardIndex.value < reviewCards.value.length) {
    return reviewCards.value[currentCardIndex.value]
  }
  return null
})

const sessionTime = computed(() => {
  return Date.now() - sessionStartTime.value
})

const averageRating = computed(() => {
  if (sessionRatings.value.length === 0) return 0
  const sum = sessionRatings.value.reduce((a, b) => a + b, 0)
  return sum / sessionRatings.value.length
})

const correctRate = computed(() => {
  if (sessionRatings.value.length === 0) return 0
  const correctCount = sessionRatings.value.filter(rating => rating >= 3).length
  return Math.round((correctCount / sessionRatings.value.length) * 100)
})

// 方法
const loadTodayCards = async () => {
  if (!userStore.isLoggedIn) {
    userStore.showLoginModalAction()
    loading.value = false
    return
  }
  
  try {
    loading.value = true
    const response = await api.fsrs.getTodayCards()
    
    if (response.data && response.data.success) {
      const payload = response.data.data
      const cards = Array.isArray(payload) ? payload : (payload?.cards || [])
      reviewCards.value = cards
      currentCardIndex.value = 0
      showAnswer.value = false
      sessionReviewedCardIds.value.clear() // 清空会话复习记录
      initialCardsCount.value = reviewCards.value.length // 记录初始卡片数
      cardStartTime.value = Date.now()
    } else {
      console.error('加载复习卡片失败:', response.data?.message || '未知错误')
    }
  } catch (error) {
    console.error('加载复习卡片失败:', error.message || error)
    if (error.message && error.message.includes('401')) {
      userStore.showLoginModalAction()
    }
  } finally {
    loading.value = false
  }
}

const handleRating = async (rating) => {
  if (!currentCard.value) return

  try {
    const timeSpent = Date.now() - cardStartTime.value
    
    const response = await api.fsrs.submitReview({
      cardId: currentCard.value.id,
      rating: rating,
      reviewTime: Math.round(timeSpent / 1000), // 以秒为单位
      timeSpentMs: timeSpent // 以毫秒为单位
    })

    if (response.data && response.data.success) {
      // 记录评级
      sessionRatings.value.push(rating)
      // 记录已复习的卡片ID
      sessionReviewedCardIds.value.add(currentCard.value.id)
      
      const feedback = response.data.data
      const currentCardData = reviewCards.value[currentCardIndex.value]
      
      // 检查卡片是否需要今天再次复习
      const nextReviewDate = new Date(feedback.nextReviewDate)
      const todayEnd = new Date()
      todayEnd.setHours(23, 59, 59, 999)
      
      if (nextReviewDate <= todayEnd) {
        // 如果卡片今天还需要复习，更新卡片信息并移到队列末尾
        const updatedCard = {
          ...currentCardData,
          due: feedback.nextReviewDate,
          state: feedback.newState,
          reps: feedback.totalReps
        }
        
        // 从当前位置移除卡片
        reviewCards.value.splice(currentCardIndex.value, 1)
        // 添加到队列末尾
        reviewCards.value.push(updatedCard)
        
        // 如果当前索引超出范围，调整索引
        if (currentCardIndex.value >= reviewCards.value.length) {
          currentCardIndex.value = reviewCards.value.length - 1
        }
      } else {
        // 卡片今天不需要再复习，直接从队列中移除
        reviewCards.value.splice(currentCardIndex.value, 1)
        
        // 如果当前索引超出范围，调整索引
        if (currentCardIndex.value >= reviewCards.value.length) {
          currentCardIndex.value = Math.max(0, reviewCards.value.length - 1)
        }
      }
      
      // 检查是否所有卡片都复习完了
      if (reviewCards.value.length === 0) {
        // 全部复习完成后，清空会话数据并更新 reviewStore
        initialCardsCount.value = 0 // 重置初始卡片数，以便显示后端最新数据
        sessionReviewedCardIds.value.clear() // 清空会话复习记录
        reviewStore.fetchStats() // 更新 Store，这样 Sidebar 等其他组件才会更新
      }
      
      // 准备显示下一张卡片
      showAnswer.value = false
      cardStartTime.value = Date.now()
    } else {
      console.error('提交复习失败:', response.data?.message || '未知错误')
    }
  } catch (error) {
    console.error('提交复习失败:', error.message || error)
    if (error.message && error.message.includes('401')) {
      userStore.showLoginModalAction()
    }
  }
}

const skipCard = () => {
  currentCardIndex.value++
  showAnswer.value = false
  cardStartTime.value = Date.now()
}

const resetReview = () => {
  currentCardIndex.value = 0
  showAnswer.value = false
  sessionRatings.value = []
  sessionReviewedCardIds.value.clear()
  initialCardsCount.value = reviewCards.value.length
  sessionStartTime.value = Date.now()
  cardStartTime.value = Date.now()
}

const openStatsModal = async () => {
  try {
    // 获取最新的统计数据，然后打开弹窗
    await reviewStore.fetchStats()
    showStats.value = true
  } catch (error) {
    console.error('获取统计数据失败:', error)
    // 即使获取失败也显示弹窗，显示空数据或错误状态
    showStats.value = true
  }
}

const checkUpcoming = async () => {
  try {
    const response = await api.fsrs.getUpcoming({ days: 7 })
    if (response.data && response.data.success) {
      upcomingCards.value = response.data.data
      showUpcoming.value = true
    }
  } catch (error) {
    console.error('加载即将到期卡片失败:', error)
  }
}

const formatTime = (milliseconds) => {
  const seconds = Math.floor(milliseconds / 1000)
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  
  if (minutes > 0) {
    return `${minutes}分${remainingSeconds}秒`
  }
  return `${remainingSeconds}秒`
}

const goHome = () => {
  uni.reLaunch({ url: '/pages/home/home' })
}

// 生命周期
onMounted(async () => {
  if (!userStore.isLoggedIn) {
    userStore.showLoginModalAction()
    loading.value = false
    return
  }
  
  await Promise.all([
    loadTodayCards(),
    reviewStore.fetchStats()
  ])
})

// 监听登录成功事件，自动重试加载
uni.$on('loginSuccess', () => {
  if (loading.value === false && reviewCards.value.length === 0) {
    loadTodayCards()
    reviewStore.fetchStats()
  }
})
</script>

<style scoped>
.review-view {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
  min-height: 100vh;
}

.review-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
  padding: 20px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.review-stats {
  display: flex;
  gap: 30px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}

.stat-label {
  font-size: 12px;
  color: #7f8c8d;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.stat-value {
  font-size: 18px;
  font-weight: bold;
  color: #2c3e50;
}

.review-controls {
  display: flex;
  gap: 10px;
}

.review-content {
  min-height: 500px;
}

.no-cards {
  text-align: center;
  padding: 60px 20px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.no-cards .h3 {
  display: block;
  color: #2c3e50;
  margin: 20px 0 10px 0;
  font-size: 20px;
  font-weight: bold;
}

.no-cards .p {
  display: block;
  color: #7f8c8d;
  margin-bottom: 30px;
  font-size: 14px;
}

.review-card-container {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  overflow: hidden;
}

.progress-bar {
  height: 4px;
  background: #ecf0f1;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #3498db, #2ecc71);
  transition: width 0.3s ease;
}

.card-counter {
  padding: 15px 20px;
  text-align: center;
  font-size: 14px;
  color: #7f8c8d;
  border-bottom: 1px solid #ecf0f1;
}

.review-complete {
  text-align: center;
  padding: 60px 20px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.complete-icon {
  margin-bottom: 20px;
}

.review-complete .h3 {
  display: block;
  color: #2c3e50;
  margin: 20px 0 10px 0;
  font-size: 20px;
  font-weight: bold;
}

.review-complete .p {
  display: block;
  color: #7f8c8d;
  margin-bottom: 30px;
  font-size: 14px;
}

.session-stats {
  display: flex;
  justify-content: center;
  gap: 40px;
  margin: 30px 0;
  padding: 20px;
  background: #f8f9fa;
  border-radius: 8px;
}

.session-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}

.complete-actions {
  display: flex;
  gap: 15px;
  justify-content: center;
  margin-top: 30px;
}

.loading-container {
  text-align: center;
  padding: 60px 20px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.loading-spinner {
  margin-bottom: 20px;
}

/* 按钮样式 */
.btn {
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: white;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background: #3498db;
}

.btn-primary:active {
  background: #2980b9;
}

.btn-secondary {
  background: #95a5a6;
}

.btn-secondary:active {
  background: #7f8c8d;
}

.btn-info {
  background: #17a2b8;
}

.btn-info:active {
  background: #138496;
}

/* 弹窗样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 12px;
  max-width: 600px;
  width: 90%;
  max-height: 80vh;
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0,0,0,0.3);
}

.modal-header {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid #ecf0f1;
}

.modal-header text {
  margin: 0;
  color: #2c3e50;
  font-size: 18px;
  font-weight: bold;
}

.modal-close {
  position: absolute;
  right: 20px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  font-size: 20px;
  color: #7f8c8d;
  cursor: pointer;
  padding: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}

.modal-close:active {
  background: #ecf0f1;
  color: #2c3e50;
}

.modal-body {
  padding: 20px;
  max-height: 60vh;
  overflow-y: auto;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .review-view {
    padding: 10px;
  }
  
  .review-header {
    flex-direction: column;
    gap: 20px;
    align-items: stretch;
  }
  
  .review-stats {
    justify-content: space-around;
  }
  
  .review-controls {
    justify-content: center;
  }
  
  .session-stats {
    flex-direction: column;
    gap: 20px;
  }
  
  .complete-actions {
    flex-direction: column;
    align-items: center;
  }
  
  .complete-actions .btn {
    width: 200px;
    justify-content: center;
  }
}
</style>
