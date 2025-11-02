<template>
  <view class="quiz-container">
    <view 
      v-for="(question, index) in questions" 
      :key="question.id"
      class="quiz-question question-container"
      :data-question-id="question.id"
      :data-question-index="index"
    >
      <!-- 题目文本 -->
      <text class="question-text">
        {{ index + 1 }}. {{ question.text }}
      </text>
      
      <!-- 选项 -->
      <radio-group 
        class="quiz-options"
        :name="`question-${question.id}`"
        :value="userAnswers[question.id] || ''"
        @change="(e) => handleRadioGroupChange(question.id, e)"
      >
        <label 
          v-for="option in question.options" 
          :key="option.id"
          class="quiz-option"
          :class="{
            'user-selected': userAnswers[question.id] === option.id,
            'correct-answer': disabled && option.id === question.correctAnswer,
            'incorrect-answer': disabled && userAnswers[question.id] === option.id && option.id !== question.correctAnswer,
            'eliminated-option': eliminatedOptions[`${question.id}-${option.id}`]
          }"
          :data-question-id="question.id"
          :data-option-id="option.id"
          @longpress="!disabled && toggleElimination(question.id, option.id)"
        >
          <radio 
            :value="option.id"
            :checked="userAnswers[question.id] === option.id"
            :disabled="disabled"
            color="#007aff"
          />
          <text class="option-text">
            {{ option.id.toUpperCase() }}. {{ option.text }}
          </text>
        </label>
      </radio-group>
    </view>
  </view>
</template>

<script>
import { ref } from 'vue'

export default {
  name: 'Quiz',
  props: {
    questions: {
      type: Array,
      required: true
    },
    userAnswers: {
      type: Object,
      default: () => ({})
    },
    disabled: {
      type: Boolean,
      default: false
    }
  },
  emits: ['answer-changed'],
  setup(props, { emit }) {
    // 响应式数据
    const eliminatedOptions = ref({}) // 记录被排除的选项
    
    // 方法
    const handleAnswerChange = (questionId, optionId) => {
      if (props.disabled) return
      
      emit('answer-changed', questionId, optionId)
    }
    
    // 处理 radio-group 的 change 事件
    const handleRadioGroupChange = (questionId, e) => {
      if (props.disabled) return
      
      const selectedValue = e.detail.value
      
      // 确保 questionId 和 selectedValue 都是正确的类型
      const normalizedQuestionId = String(questionId)
      const normalizedAnswer = String(selectedValue)
      
      emit('answer-changed', normalizedQuestionId, normalizedAnswer)
    }
    
    const toggleElimination = (questionId, optionId) => {
      if (props.disabled) return
      
      const key = `${questionId}-${optionId}`
      eliminatedOptions.value[key] = !eliminatedOptions.value[key]
      
      // 给用户反馈
      uni.showToast({
        title: eliminatedOptions.value[key] ? '已排除选项' : '取消排除',
        icon: 'none',
        duration: 1000
      })
    }
    
    return {
      eliminatedOptions,
      handleAnswerChange,
      handleRadioGroupChange,
      toggleElimination
    }
  }
}
</script>

<style scoped>
.quiz-container {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 100%;
}

.quiz-question {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  padding: 16px;
  transition: box-shadow 0.2s ease;
}

.quiz-question:hover {
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.question-text {
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 15px;
  color: #374151;
  line-height: 1.5;
  word-wrap: break-word;
  display: block;
}

.quiz-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quiz-option {
  display: flex;
  align-items: flex-start;
  padding: 12px 15px;
  background: #f8f9fa;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
  min-height: 44px;
}

.quiz-option:hover {
  background: #f1f3f4;
  border-color: #007aff;
}

.quiz-option radio {
  margin-right: 10px;
  margin-top: 2px;
  flex-shrink: 0;
}

.option-text {
  flex: 1;
  line-height: 1.4;
  word-wrap: break-word;
  min-width: 0;
  font-size: 14px;
}

/* 用户选择的选项 */
.quiz-option.user-selected {
  background: rgba(0, 122, 255, 0.1);
  border-color: #007aff;
  font-weight: 500;
}

/* 正确答案样式（仅在禁用状态下显示） */
.quiz-option.correct-answer {
  background: rgba(40, 167, 69, 0.1);
  border-color: #28a745;
  color: #28a745;
}

.quiz-option.correct-answer::after {
  content: '✓';
  position: absolute;
  right: 15px;
  top: 50%;
  transform: translateY(-50%);
  color: #28a745;
  font-weight: bold;
  font-size: 18px;
}

/* 错误答案样式（仅在禁用状态下显示） */
.quiz-option.incorrect-answer {
  background: rgba(220, 53, 69, 0.1);
  border-color: #dc3545;
  color: #dc3545;
}

.quiz-option.incorrect-answer::after {
  content: '✗';
  position: absolute;
  right: 15px;
  top: 50%;
  transform: translateY(-50%);
  color: #dc3545;
  font-weight: bold;
  font-size: 18px;
}

/* 被排除的选项样式 */
.quiz-option.eliminated-option {
  opacity: 0.5;
  background: #f0f0f0;
  text-decoration: line-through;
}

.quiz-option.eliminated-option::before {
  content: '已排除';
  position: absolute;
  top: 5px;
  right: 10px;
  font-size: 10px;
  color: #6b7280;
  background: white;
  padding: 2px 4px;
  border-radius: 3px;
}

/* 禁用状态下的样式 */
.quiz-option.disabled {
  cursor: default;
}

.quiz-option.disabled:hover {
  background: inherit;
  border-color: inherit;
}

/* 高亮题目动画 */
.quiz-question.highlight-question {
  animation: highlight-pulse 1s ease-out;
  border: 2px solid #ffc107 !important;
  background-color: rgba(255, 248, 225, 0.5) !important;
}

@keyframes highlight-pulse {
  0% { box-shadow: 0 0 0 0 rgba(255, 193, 7, 0.7); }
  70% { box-shadow: 0 0 0 15px rgba(255, 193, 7, 0); }
  100% { box-shadow: 0 0 0 0 rgba(255, 193, 7, 0); }
}

/* 移动端优化 */
/* #ifndef H5 */
.quiz-question {
  padding: 15px;
}

.question-text {
  font-size: 15px;
}

.quiz-option {
  padding: 10px 12px;
}

.option-text {
  font-size: 14px;
}
/* #endif */
</style>
