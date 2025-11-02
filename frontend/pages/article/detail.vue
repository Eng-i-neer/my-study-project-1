<template>
  <view class="reading-view" :class="{ 'has-floating-pane': isFloatingPane && interactivePaneOpen }">
    <!-- 加载状态 -->
    <view v-if="loading" class="state-container">
      <text class="state-text">正在加载文章...</text>
    </view>
    
    <!-- 错误状态 -->
    <view v-else-if="error" class="state-container">
      <text class="error-text">{{ error }}</text>
      <button class="retry-btn" @click="retry">
        <text>🔄 重试</text>
      </button>
    </view>

    <!-- 主内容区域 -->
    <view v-else-if="article" class="content-wrapper">
      <!-- 文章面板 -->
      <view class="article-pane">
        <!-- 文章控制按钮 -->
        <view class="article-controls">
          <button 
            class="control-btn translation-btn"
            :class="{ active: showTranslation }"
            @click="toggleTranslation"
          >
            <text class="btn-icon">🌐</text>
            <text class="btn-text">{{ showTranslation ? '隐藏全部翻译' : '显示全部翻译' }}</text>
          </button>
          
          <!-- <button 
            class="control-btn mode-toggle"
            :class="{ chinese: languageMode === 'chinese', english: languageMode === 'english' }"
            @click="toggleLanguageMode"
          >
            <text class="btn-icon">🔤</text>
            <text class="btn-text">{{ languageMode === 'chinese' ? '中文模式' : 'English Mode' }}</text>
          </button> -->
        </view>
        
        <!-- 文章标题 -->
        <view class="article-title-section">
          <text class="article-title">{{ article.title || '文章标题' }}</text>
        </view>
        
        <!-- 文章渲染器 -->
        <ArticleRenderer 
          :article="article"
          :annotations="annotations"
          :show-translation="showTranslation"
          @mark-word="handleMarkWord"
          @mark-sentence="handleMarkSentence"
          @annotation-created="reloadAnnotations"
        />
      </view>
      
      <!-- 调整分隔条（大屏设备显示）-->
      <view 
        v-show="interactivePaneOpen && isFloatingPane"
        class="resizer"
        @touchstart="handleResizeStart"
      ></view>
      
      <!-- 交互面板 -->
      <view 
        class="interactive-pane" 
        ref="interactivePaneRef"
        v-show="interactivePaneOpen"
        :class="{ floating: isFloatingPane }"
      >
        <InteractivePane 
          :article="article"
          :open="interactivePaneOpen"
          :quiz-submitted="quizSubmitted"
          :user-answers="userAnswers"
          :test-result="testResult"
          @answer-changed="handleAnswerChanged"
          @quiz-submitted="handleQuizSubmitted"
          @quiz-reset="handleQuizReset"
          @quiz-restart="handleQuizRestart"
          @close="closeInteractivePane"
        />
      </view>
      
      <!-- 答题区显示按钮 (当隐藏时显示，且文章有题目时才显示) -->
      <button 
        v-if="!interactivePaneOpen && article.questions && article.questions.length > 0"
        class="show-interactive-pane-btn"
        :class="{ 'has-questions': article.questions && article.questions.length > 0 }"
        @click="showInteractivePane"
      >
        <text class="pane-btn-mobile">❓ 答题</text>
      </button>
    </view>
    
    <!-- 默认状态 -->
    <view v-else class="state-container">
      <text class="state-icon">📖</text>
      <text class="state-title">请选择一篇文章开始学习</text>
      <text class="state-desc">从左侧边栏选择您要阅读的文章</text>
    </view>
  </view>
</template>

<script setup>
import { onLoad } from '@dcloudio/uni-app'
import { ref, onMounted, nextTick } from 'vue'
import { useArticlesStore } from '@/stores/articles.js'
import { useUserStore } from '@/stores/user.js'
import { useReviewStore } from '@/stores/review.js'
import ArticleRenderer from '@/components/ArticleRenderer.vue'
import InteractivePane from '@/components/InteractivePane.vue'
import { articlesApi, userApi } from '@/common/api.js'

const articlesStore = useArticlesStore()
const userStore = useUserStore()
const reviewStore = useReviewStore()

// 响应式数据
const loading = ref(false)
const error = ref('')
const article = ref(null)
const annotations = ref([])
const showTranslation = ref(false)
const languageMode = ref('chinese')
const quizSubmitted = ref(false)
const userAnswers = ref({})
const testResult = ref(null)
const interactivePaneRef = ref(null)
const interactivePaneOpen = ref(true) // 默认显示答题区（上下布局）
const isFloatingPane = ref(false)

// 方法
const reloadAnnotations = async () => {
  if (!article.value?.id) return
  try {
    const res = await articlesApi.getArticleAnnotations(article.value.id)
    annotations.value = res.data?.data || res.data || []
    
    // 刷新复习统计，确保侧边栏徽标数字实时更新
    if (reviewStore?.fetchStats) {
      try {
        await reviewStore.fetchStats()
      } catch (statsError) {
        console.warn('重载标注后刷新统计失败:', statsError)
      }
    }
  } catch (e) {
    console.warn('获取标注失败:', e)
    annotations.value = []
  }
}

const loadArticle = async (id) => {
  if (!id) return
  
  loading.value = true
  error.value = ''
  
  try {
    // 从 store 获取文章数据
    const data = await articlesStore.fetchArticle(id)
    article.value = data
    
    // 获取标注数据
    await reloadAnnotations()
    
    // 重置状态
    showTranslation.value = false
    quizSubmitted.value = false
    userAnswers.value = {}
    testResult.value = null
    
    // 检查是否有已保存的测验结果
    const savedResult = userStore.getLatestTestResult?.(id)
    if (savedResult) {
      quizSubmitted.value = true
      userAnswers.value = savedResult.answers || {}
      testResult.value = savedResult
    } else {
      // 加载进行中的答案
      const savedAnswers = userStore.getInProgressAnswers?.(id)
      if (savedAnswers) {
        userAnswers.value = savedAnswers
      }
    }
    
  } catch (e) {
    error.value = e.message || '加载文章失败'
    console.error('加载文章失败:', e)
  } finally {
    loading.value = false
  }
}

const retry = () => {
  if (article.value?.id) {
    loadArticle(article.value.id)
  }
}

const toggleTranslation = () => {
  showTranslation.value = !showTranslation.value
}

const toggleLanguageMode = () => {
  languageMode.value = languageMode.value === 'chinese' ? 'english' : 'chinese'
}

const handleMarkWord = (word) => {
  if (article.value) {
    userStore.addWordToVocabulary?.(word, article.value.id)
  }
}

const handleMarkSentence = (sentence) => {
  // 这里可以实现句子标记的逻辑
}

const handleAnswerChanged = (questionId, answerId) => {
  // 标准化键和值，确保类型一致
  const normalizedQuestionId = String(questionId)
  const normalizedAnswerId = String(answerId)
  
  userAnswers.value[normalizedQuestionId] = normalizedAnswerId
  
  // 保存进行中的答案
  if (article.value && !quizSubmitted.value) {
    userStore.saveInProgressAnswers?.(article.value.id, userAnswers.value)
  }
}

const handleQuizSubmitted = async (result) => {
  quizSubmitted.value = true
  testResult.value = result
  
  // 保存测验结果（由store负责服务端同步）
  if (article.value) {
    await userStore.saveTestResult?.(article.value.id, result)
  }
  
  // 显示完成提示
  uni.showToast({
    title: `测验完成！正确率 ${result.scorePercentage}%`,
    icon: 'success',
    duration: 2000
  })
}

const handleQuizReset = async () => {
  if (!article.value) return
  
  const confirmReset = await new Promise((resolve) => {
    uni.showModal({
      title: '重置确认',
      content: '确定要重置测验吗？这将清除当前的答案和历史记录。',
      success: (res) => resolve(res.confirm)
    })
  })
  
  if (confirmReset) {
    quizSubmitted.value = false
    userAnswers.value = {}
    testResult.value = null
    
    // 清除保存的数据
    userStore.clearTestHistory?.(article.value.id)
    
    uni.showToast({
      title: '测验已重置',
      icon: 'success'
    })
  }
}

// 重新测试方法 - 只清除当前测试状态，保留历史记录
const handleQuizRestart = () => {
  // 重置测验状态，但不清除历史记录
  quizSubmitted.value = false
  userAnswers.value = {}
  testResult.value = null
  
  // 不调用 userStore.clearTestHistory，保留历史记录
  // 只清除进行中的答案
  if (article.value) {
    userStore.saveInProgressAnswers?.(article.value.id, {})
  }
}

// InteractivePane 控制方法
const showInteractivePane = () => {
  interactivePaneOpen.value = true
}

const closeInteractivePane = () => {
  interactivePaneOpen.value = false
}

// 面板调整相关方法
const handleResizeStart = (e) => {
  // 简化版本，只支持触摸
  console.log('调整面板大小（功能待完善）')
  e.preventDefault()
}

onLoad(async (query) => {
  // 初始化用户登录状态
  userStore.initialize?.().catch(() => {})
  
  const id = query?.id
  if (id) {
    await loadArticle(id)
  } else {
    error.value = '缺少文章ID参数'
  }
})

onMounted(() => {
  // 默认显示答题区（上下布局）
  interactivePaneOpen.value = true
  
  // 计算是否使用悬浮面板（平板/大屏设备）
  try {
    const sys = uni.getSystemInfoSync()
    isFloatingPane.value = sys.windowWidth >= 900
    
    // 监听窗口大小变化
    uni.onWindowResize && uni.onWindowResize((res) => {
      isFloatingPane.value = res.size.windowWidth >= 900
    })
  } catch (e) {
    console.warn('获取系统信息失败:', e)
  }
})
</script>

<style scoped>
.reading-view {
  height: 100%;
  min-height: 100vh;
}

.state-container {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  height: 400px;
  text-align: center;
  gap: 15px;
}

.state-text,
.error-text {
  color: #6b7280;
  font-size: 16px;
}

.error-text {
  color: #dc3545;
}

.retry-btn {
  padding: 10px 20px;
  background: #007aff;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s ease;
}

.retry-btn:hover {
  background: #0056b3;
}

.state-icon {
  font-size: 48px;
  margin-bottom: 10px;
}

.state-title {
  color: #374151;
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 5px;
}

.state-desc {
  color: #6b7280;
  font-size: 14px;
}

/* 主内容区布局 */
.content-wrapper {
  display: flex;
  flex-direction: column;
  height: auto;
  gap: 0;
  overflow: visible;
  position: relative;
}

/* 大屏设备使用左右布局 */
@media (min-width: 900px) {
  .content-wrapper {
    flex-direction: row;
    height: calc(100vh - 80px);
    overflow: hidden;
  }
}

.article-pane {
  padding: 20px;
  padding-bottom: 20px;
  margin-bottom: 20px;
  min-width: auto;
  height: auto;
  overflow-y: visible;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

/* 大屏设备文章面板样式 */
@media (min-width: 900px) {
  .article-pane {
    flex: 2;
    min-width: 400px;
    height: 100%;
    overflow-y: auto;
    padding: 20px;
    padding-bottom: 20px;
    margin-bottom: 0;
  }
}

/* 文章标题样式 */
.article-title-section {
  margin-bottom: 20px;
  padding: 10px 0;
  border-bottom: 2px solid #007aff;
  padding-left: 0;
}

.article-title {
  color: #007aff;
  font-size: clamp(1.2rem, 3.5vw + 0.3rem, 1.75rem);
  font-weight: 600;
  display: block;
  margin: 0;
  line-height: 1.3;
}

.article-controls {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.control-btn {
  font-size: 0.9em;
  padding: 10px 15px;
  border: none;
  background-color: #6c757d;
  color: white;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: center;
  min-width: 140px;
  flex-shrink: 0;
  width: auto;
  margin: 0;
  line-height: normal;
}

.control-btn:hover {
  opacity: 0.9;
  transform: scale(1.02);
}

.control-btn.active {
  background-color: #007aff;
}

.control-btn::after {
  border: none;
}

/* 模式切换按钮样式 */
.mode-toggle.chinese {
  background-color: #1976d2;
}

.mode-toggle.english {
  background-color: #388e3c;
}

.mode-toggle.chinese:hover {
  background-color: #1565c0;
}

.mode-toggle.english:hover {
  background-color: #2e7d32;
}

.btn-icon {
  font-size: 16px;
}

.btn-text {
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.3px;
}

.interactive-pane {
  width: 100%;
  min-width: auto;
  max-width: none;
  padding-left: 0;
  height: auto;
  overflow-y: visible;
  display: flex;
  flex-direction: column;
}

/* 大屏设备交互面板样式 */
@media (min-width: 900px) {
  .interactive-pane {
    flex: 1;
    min-width: 280px;
    max-width: 500px;
    height: 100%;
    overflow-y: auto;
    padding-left: 10px;
    width: auto;
  }
  
  /* 大屏设备悬浮面板添加分隔线 */
  .interactive-pane.floating {
    border-left: 1px solid #e5e7eb;
    background: #fff;
  }
  
  /* 分隔条在大屏设备显示 */
  .resizer {
    display: block;
    width: 4px;
    background-color: #e5e7eb;
    cursor: col-resize;
    transition: background-color 0.2s ease;
    flex-shrink: 0;
    height: 100%;
  }
  
  .resizer:hover {
    background-color: #007aff;
  }
}

/* 答题区显示按钮 */
.show-interactive-pane-btn {
  position: fixed;
  right: 12px;
  bottom: 100px;
  background-color: #007aff;
  color: white;
  border: none;
  padding: 5px 10px;
  border-radius: 14px;
  box-shadow: 0 2px 6px rgba(0, 122, 255, 0.3);
  z-index: 100;
  opacity: 0.8;
  font-size: 11px;
  min-width: 50px;
  text-align: center;
  height: 24px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.show-interactive-pane-btn:active {
  opacity: 1;
  transform: scale(0.95);
}

.pane-btn-mobile {
  font-size: 11px;
}

/* 当有题目时，按钮稍微明显一些 */
.show-interactive-pane-btn.has-questions {
  opacity: 0.85;
}

.show-interactive-pane-btn.has-questions:active {
  opacity: 1;
}

</style>
