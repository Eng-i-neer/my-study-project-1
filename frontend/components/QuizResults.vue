<template>
  <view class="quiz-results">
    <!-- 分数展示 -->
    <view class="score-display">
      <text>正确率：</text>
      <view class="progress-bar-container">
        <view 
          class="progress-bar"
          :class="progressBarClass"
          :style="{ width: `${result.scorePercentage}%` }"
        ></view>
      </view>
      <text class="score-percentage">{{ result.scorePercentage }}%</text>
    </view>
    
    <!-- 分数总结 -->
    <view class="score-summary">
      <view class="score-header" :style="{ color: feedbackColor }">
        <text class="feedback-icon" v-html="feedbackIcon"></text>
        <text class="feedback-title">{{ feedbackText }}</text>
      </view>
      
      <view class="score-details">
        <view class="score-item">
          <text class="score-label">正确率</text>
          <text class="score-value" :style="{ color: feedbackColor }">
            {{ result.scorePercentage }}%
          </text>
        </view>
        
        <view class="score-item">
          <text class="score-label">完成用时</text>
          <text class="score-value">{{ formatTime(result.timeSpent || 0) }}</text>
        </view>
        
        <view class="score-item">
          <text class="score-label">答对题数</text>
          <text class="score-value">{{ result.correctCount }}/{{ result.totalQuestions }}</text>
        </view>
      </view>
    </view>
    
    <!-- 题目解析 -->
    <view class="quiz-explanations">
      <!-- 重新测验按钮 -->
      <view class="results-controls-inline">
        <button 
          class="button secondary-button full-width-button"
          @click="$emit('restart-quiz')"
        >
          <text class="btn-icon">🔄</text>
          <text>重新测试</text>
        </button>
      </view>
      
      <text class="explanations-title">题目解析</text>
      
      <view 
        v-for="(questionResult, index) in result.questionsWithAnswers" 
        :key="questionResult.id"
        class="explanation-item"
        :class="{ 
          correct: questionResult.isCorrect, 
          incorrect: !questionResult.isCorrect 
        }"
      >
        <!-- 解析头部 -->
        <view class="explanation-header">
          <text class="question-number">问题 {{ index + 1 }}</text>
          <text v-if="questionResult.questionType" class="question-type">
            {{ questionResult.questionType }}
          </text>
        </view>
        
        <!-- 题目内容 -->
        <view class="question-content">
          <text>{{ questionResult.text }}</text>
        </view>
        
        <!-- 答案部分 -->
        <view class="answer-section">
          <view 
            class="user-answer"
            :class="{ correct: questionResult.isCorrect, incorrect: !questionResult.isCorrect }"
          >
            <text class="answer-label">你的答案: </text>
            <text v-if="questionResult.userAnswer" class="answer-text">
              {{ questionResult.userAnswer.toUpperCase() }}. {{ getOptionText(questionResult.id, questionResult.userAnswer) }}
            </text>
            <text v-else class="no-answer">(未作答)</text>
          </view>
          
          <view v-if="!questionResult.isCorrect" class="correct-answer">
            <text class="answer-label">正确答案: </text>
            <text class="answer-text">
              {{ questionResult.correctAnswer.toUpperCase() }}. {{ getOptionText(questionResult.id, questionResult.correctAnswer) }}
            </text>
          </view>
        </view>
        
        <!-- 解析内容 -->
        <view class="explanation-section">
          <view class="main-explanation">
            <text class="explanation-label">解析: </text>
            <text class="explanation-text">{{ questionResult.explanation || '暂无解析' }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { computed } from 'vue'

export default {
  name: 'QuizResults',
  props: {
    result: {
      type: Object,
      required: true
    },
    questions: {
      type: Array,
      required: true
    }
  },
  emits: ['export-pdf', 'restart-quiz'],
  setup(props) {
    // 计算属性
    const progressBarClass = computed(() => {
      const percentage = props.result.scorePercentage
      if (percentage >= 80) return 'success'
      if (percentage >= 60) return 'warning'
      return 'danger'
    })
    
    const feedbackColor = computed(() => {
      const percentage = props.result.scorePercentage
      if (percentage === 100) return '#28a745'
      if (percentage >= 80) return '#007aff'
      if (percentage >= 60) return '#ffc107'
      return '#dc3545'
    })
    
    const feedbackIcon = computed(() => {
      const percentage = props.result.scorePercentage
      if (percentage === 100) return '👑'
      if (percentage >= 80) return '⭐'
      if (percentage >= 60) return '👍'
      return '📚'
    })
    
    const feedbackText = computed(() => {
      const percentage = props.result.scorePercentage
      const correct = props.result.correctCount
      const total = props.result.totalQuestions
      
      if (percentage === 100) {
        return `太棒了！全对 (${correct}/${total})！`
      } else if (percentage >= 80) {
        return `表现不错！答对了 ${correct}/${total} 题。`
      } else if (percentage >= 60) {
        return `继续加油！答对了 ${correct}/${total} 题。`
      } else {
        return `需要更多练习。答对了 ${correct}/${total} 题。`
      }
    })
    
    // 方法
    const getOptionText = (questionId, optionId) => {
      const question = props.questions.find(q => q.id === questionId)
      if (!question) return optionId
      
      const option = question.options.find(opt => opt.id === optionId)
      return option ? option.text : optionId
    }
    
    const formatTime = (seconds) => {
      if (!seconds) return '0:00'
      
      const hours = Math.floor(seconds / 3600)
      const minutes = Math.floor((seconds % 3600) / 60)
      const secs = seconds % 60
      
      if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
      } else {
        return `${minutes}:${secs.toString().padStart(2, '0')}`
      }
    }
    
    return {
      progressBarClass,
      feedbackColor,
      feedbackIcon,
      feedbackText,
      getOptionText,
      formatTime
    }
  }
}
</script>

<style scoped>
.quiz-results {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.score-display {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 20px;
}

.progress-bar-container {
  flex: 1;
  height: 8px;
  background: #e5e7eb;
  border-radius: 4px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  transition: width 0.5s ease;
  border-radius: 4px;
}

.progress-bar.success {
  background: #28a745;
}

.progress-bar.warning {
  background: #ffc107;
}

.progress-bar.danger {
  background: #dc3545;
}

.score-percentage {
  font-weight: bold;
  font-size: 18px;
  color: #007aff;
  min-width: 50px;
}

.score-summary {
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  margin-bottom: 20px;
}

.score-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 15px;
}

.feedback-icon {
  font-size: 24px;
}

.feedback-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.score-details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 15px;
}

.score-item {
  text-align: center;
  padding: 10px;
  background: #f8f9fa;
  border-radius: 6px;
}

.score-label {
  display: block;
  font-size: 14px;
  color: #6b7280;
  margin-bottom: 5px;
}

.score-value {
  display: block;
  font-size: 18px;
  font-weight: bold;
}

.results-controls-inline {
  margin-bottom: 20px;
}

.full-width-button {
  width: 100%;
  max-width: none;
  min-width: auto;
}

.explanations-title {
  color: #007aff;
  margin-bottom: 15px;
  font-size: 18px;
  font-weight: 600;
  display: block;
}

.explanation-item {
  background: white;
  padding: 20px;
  margin-bottom: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.explanation-item.correct {
  border-left: 4px solid #28a745;
}

.explanation-item.incorrect {
  border-left: 4px solid #dc3545;
}

.explanation-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.question-number {
  font-weight: bold;
  color: #007aff;
}

.question-type {
  background: #007aff;
  color: white;
  padding: 4px 8px;
  border-radius: 12px;
  font-size: 12px;
}

.question-content {
  margin-bottom: 15px;
  font-weight: 500;
  line-height: 1.5;
}

.question-content text {
  color: #374151;
}

.answer-section {
  margin-bottom: 15px;
}

.user-answer,
.correct-answer {
  margin-bottom: 8px;
  padding: 8px 12px;
  border-radius: 6px;
}

.user-answer.correct {
  background: rgba(40, 167, 69, 0.1);
  color: #28a745;
}

.user-answer.incorrect {
  background: rgba(220, 53, 69, 0.1);
  color: #dc3545;
}

.correct-answer {
  background: rgba(40, 167, 69, 0.1);
  color: #28a745;
}

.answer-label {
  font-weight: 600;
}

.answer-text {
  font-weight: normal;
}

.no-answer {
  font-style: italic;
  color: #6b7280;
}

.explanation-section {
  background: #f8f9fa;
  padding: 15px;
  border-radius: 6px;
}

.explanation-label {
  font-weight: 600;
  color: #374151;
}

.explanation-text {
  line-height: 1.6;
  color: #374151;
}

/* 原来的底部按钮样式，已移至内联位置 */
/* .results-controls {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin: 30px 0 20px 0;
  flex-wrap: wrap;
} */

.button {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 32px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 16px;
  min-width: 160px;
  justify-content: center;
  font-weight: 500;
}

.button.primary-button {
  background: #007aff;
  color: white;
}

.button.primary-button:hover {
  background: #0056b3;
  transform: translateY(-1px);
}

.button.secondary-button {
  background: #6c757d;
  color: white;
}

.button.secondary-button:hover {
  background: #5a6268;
  transform: translateY(-1px);
}

.btn-icon {
  font-size: 18px;
}

/* 移动端优化 */
/* #ifndef H5 */
.score-display {
  flex-direction: column;
  align-items: stretch;
  text-align: center;
}

.score-details {
  grid-template-columns: 1fr;
}

.explanation-header {
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.explanation-item {
  padding: 15px;
}
/* #endif */
</style>
