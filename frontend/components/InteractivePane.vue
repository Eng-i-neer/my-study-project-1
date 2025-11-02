<template>
  <view class="interactive-pane" :class="{ collapsed: !open }">
    <!-- 面板头部 -->
    <view class="interactive-pane-header">
      <view class="header-left">
        <text class="header-title">答题区</text>
      </view>
      <view class="header-right">
        <button 
          class="close-pane-btn"
          @click="$emit('close')"
        >
          <text class="close-icon">✕</text>
        </button>
      </view>
    </view>
    
    <!-- 测验区域 -->
    <view 
      v-if="article.questions && article.questions.length > 0"
      class="quiz-section card"
      :style="{ display: quizSubmitted ? 'none' : 'block' }"
    >
      
      <Quiz 
        :questions="article.questions"
        :user-answers="userAnswers"
        :disabled="quizSubmitted"
        @answer-changed="handleAnswerChanged"
      />
      
      <view class="quiz-controls">
        <button 
          class="button primary-button"
          :disabled="quizSubmitted || isSubmitting"
          @click="submitQuiz"
        >
          <text>{{ isSubmitting ? '提交中...' : '提交答案' }}</text>
        </button>
        
        <button 
          class="button"
          :disabled="!quizSubmitted"
          @click="resetQuiz"
        >
          <text>重置测验</text>
        </button>
        
      </view>
    </view>
    
    <!-- 结果区域 -->
    <view 
      v-if="quizSubmitted && testResult"
      class="results-section card"
    >
      <text class="section-title">测验结果</text>
      
      <QuizResults 
        :result="testResult"
        :questions="article.questions"
        @export-pdf="exportToPdf"
        @restart-quiz="restartQuiz"
      />
    </view>
    
    <!-- 无测验提示 -->
    <view 
      v-else-if="!article.questions || article.questions.length === 0"
      class="no-quiz-section card"
    >
      <view class="no-quiz-message">
        <text class="info-icon">ℹ</text>
        <text class="no-quiz-title">暂无测验题目</text>
        <text class="no-quiz-desc">该文章暂时没有配套的测验题目</text>
      </view>
    </view>
  </view>
</template>

<script>
import { ref, computed } from 'vue'
import Quiz from './Quiz.vue'
import QuizResults from './QuizResults.vue'

export default {
  name: 'InteractivePane',
  components: {
    Quiz,
    QuizResults
  },
  props: {
    article: {
      type: Object,
      required: true
    },
    open: {
      type: Boolean,
      default: true
    },
    quizSubmitted: {
      type: Boolean,
      default: false
    },
    userAnswers: {
      type: Object,
      default: () => ({})
    },
    testResult: {
      type: Object,
      default: null
    }
  },
  emits: [
    'answer-changed',
    'quiz-submitted', 
    'quiz-reset',
    'quiz-restart',
    'close'
  ],
  setup(props, { emit }) {
    // 响应式数据
    const isSubmitting = ref(false)
    
    // 计算属性
    const hasQuestions = computed(() => {
      return props.article.questions && props.article.questions.length > 0
    })
    
    const allQuestionsAnswered = computed(() => {
      if (!hasQuestions.value) return false
      
      return props.article.questions.every(question => 
        props.userAnswers[question.id]
      )
    })
    
    // 方法
    const handleAnswerChanged = (questionId, answerId) => {
      emit('answer-changed', questionId, answerId)
    }
    
    const submitQuiz = async () => {
      if (isSubmitting.value) return
      isSubmitting.value = true
      
      if (!hasQuestions.value) {
        isSubmitting.value = false
        return
      }
      
      // 验证提交状态
      console.log('提交测验 - 题目数:', props.article.questions?.length, '已答题数:', Object.keys(props.userAnswers).length)
      
      // 检查是否所有题目都已回答 - 标准化 ID 匹配
      const unansweredQuestions = props.article.questions.filter(
        question => {
          // 标准化题目 ID 为字符串
          const questionId = String(question.id)
          const answer = props.userAnswers[questionId]
          
          const hasAnswer = answer && answer !== '' && answer !== null && answer !== undefined
          return !hasAnswer
        }
      )
      
      if (unansweredQuestions.length > 0) {
        const confirmSubmit = await new Promise((resolve) => {
          uni.showModal({
            title: '提交确认',
            content: `您还有 ${unansweredQuestions.length} 道题目未回答，确定要提交吗？`,
            success: (res) => resolve(res.confirm)
          })
        })
        if (!confirmSubmit) {
          isSubmitting.value = false
          return
        }
      }
      
      // 计算得分
      let correctCount = 0
      const answers = {}
      const questionsWithAnswers = []
      
      props.article.questions.forEach(question => {
        // 标准化题目 ID
        const questionId = String(question.id)
        const userAnswer = props.userAnswers[questionId] || ''
        const isCorrect = userAnswer === question.correctAnswer
        
        if (isCorrect) {
          correctCount++
        }
        
        answers[questionId] = userAnswer
        questionsWithAnswers.push({
          id: questionId,
          text: question.text,
          userAnswer: userAnswer,
          correctAnswer: question.correctAnswer,
          isCorrect: isCorrect,
          explanation: question.explanation,
          questionType: question.questionType
        })
      })
      
      const scorePercentage = Math.round((correctCount / props.article.questions.length) * 100)
      
      // 创建结果对象
      const result = {
        timestamp: new Date().toISOString(),
        articleId: props.article.id,
        articleTitle: props.article.title,
        totalQuestions: props.article.questions.length,
        correctCount: correctCount,
        scorePercentage: scorePercentage,
        timeSpent: 0,
        answers: answers,
        questionsWithAnswers: questionsWithAnswers
      }
      
      emit('quiz-submitted', result)
      // 父组件会把 quizSubmitted 置为 true，从而禁用按钮；这里无需复位 isSubmitting
    }
    
    const resetQuiz = async () => {
      const confirmReset = await new Promise((resolve) => {
        uni.showModal({
          title: '重置确认',
          content: '确定要重置测验吗？这将清除当前的答案和历史记录。',
          success: (res) => resolve(res.confirm)
        })
      })
      
      if (confirmReset) {
        emit('quiz-reset')
      }
    }
    
    // 重新测试方法 - 清除当前结果，重新开始答题
    const restartQuiz = async () => {
      const confirmRestart = await new Promise((resolve) => {
        uni.showModal({
          title: '重新测试确认',
          content: '确定要重新测试吗？这将清除当前的测试结果，您可以重新作答。',
          confirmText: '重新测试',
          cancelText: '取消',
          success: (res) => resolve(res.confirm)
        })
      })
      
      if (confirmRestart) {
        // 触发重新测试事件，让父组件处理状态重置
        emit('quiz-restart')
        
        uni.showToast({
          title: '已重置，可重新作答',
          icon: 'success',
          duration: 1500
        })
      }
    }
    
    const exportToPdf = () => {
      // PDF导出功能待实现
      uni.showToast({
        title: 'PDF导出功能待实现',
        icon: 'none'
      })
    }
    
    
    return {
      hasQuestions,
      allQuestionsAnswered,
      isSubmitting,
      handleAnswerChanged,
      submitQuiz,
      resetQuiz,
      restartQuiz,
      exportToPdf
    }
  }
}
</script>

<style scoped>
.interactive-pane {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: 100%;
  overflow-y: auto;
  transition: all 0.3s ease-in-out;
  font-family: 'Arial', 'Helvetica Neue', Helvetica, sans-serif;
  line-height: 1.6;
}

.interactive-pane.collapsed {
  width: 0 !important;
  min-width: 0 !important;
  max-width: 0 !important;
  opacity: 0;
  overflow: hidden;
}

.interactive-pane-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 18px;
  border-bottom: 1px solid #e5e7eb;
  background-color: #fff;
  flex-shrink: 0;
  min-height: 52px;
  width: 100%;
  box-sizing: border-box;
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
  margin-left: 16px;
}

.header-title {
  margin: 0;
  color: #3b82f6;
  white-space: nowrap;
  font-size: 18px;
  font-weight: 600;
  border-bottom: 2px solid #3b82f6;
  padding-bottom: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.close-pane-btn {
  background: none;
  border: none;
  font-size: 18px;
  color: #6b7280;
  cursor: pointer;
  padding: 8px;
  transition: all 0.2s ease;
  flex-shrink: 0;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
}

.close-pane-btn:hover {
  color: #3b82f6;
  background-color: #f3f4f6;
  transform: scale(1.1);
}

.close-icon {
  font-size: 16px;
  line-height: 1;
}

.card {
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  padding: 16px;
}

.section-title {
  color: #007aff;
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 15px;
  display: block;
}

.no-quiz-message {
  text-align: center;
  padding: 40px 20px;
  color: #6b7280;
}

.info-icon {
  font-size: 48px;
  margin-bottom: 20px;
  color: #3b82f6;
  display: block;
}

.no-quiz-title {
  margin-bottom: 10px;
  color: #374151;
  font-size: 16px;
  font-weight: 600;
  display: block;
}

.no-quiz-desc {
  color: #6b7280;
  font-size: 14px;
  display: block;
}

.quiz-controls {
  display: flex;
  gap: 10px;
  justify-content: center;
  margin-top: 20px;
}

.quiz-controls .button {
  font-size: 14px;
  padding: 10px 15px;
  border: none;
  background-color: #6b7280;
  color: white;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: center;
  min-width: 90px;
  flex: 1;
}

.quiz-controls .button.primary-button {
  background-color: #007aff;
}

.quiz-controls .button:hover {
  background-color: #5a6268;
  transform: translateY(-1px);
}

.quiz-controls .button.primary-button:hover {
  background-color: #0056b3;
}

.quiz-controls .button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

/* 移动端优化 */
/* #ifndef H5 */
.interactive-pane {
  height: auto !important;
  overflow-y: visible !important;
}

.interactive-pane-header {
  padding: 12px 16px;
}

.header-title {
  font-size: 16px;
}

.close-pane-btn {
  width: 36px;
  height: 36px;
  padding: 6px;
}

.close-icon {
  font-size: 14px;
}

.quiz-controls {
  gap: 10px;
}

.quiz-controls .button {
  padding: 12px 10px;
  font-size: 14px;
}
/* #endif */

/* 小屏幕优化 */
@media (max-width: 480px) {
  .interactive-pane-header {
    padding: 10px 14px;
  }
  
  .header-title {
    font-size: 15px;
  }
  
  .close-pane-btn {
    width: 32px;
    height: 32px;
    padding: 4px;
  }
  
  .close-icon {
    font-size: 12px;
  }
}
</style>
