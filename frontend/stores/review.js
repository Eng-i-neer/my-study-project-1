import { defineStore } from 'pinia'
import api from '@/common/api.js'
import { ref, computed } from 'vue'

export const useReviewStore = defineStore('review', () => {
  // State: 存储统计数据
  const stats = ref(null)
  const loading = ref(false)
  const error = ref(null)

  // Actions: 获取和更新数据的方法
  const fetchStats = async () => {
    try {
      loading.value = true
      error.value = null
      const response = await api.fsrs.getStats()
      
      if (response.data && response.data.success) {
        stats.value = response.data.data || {}
      } else {
        throw new Error(response.data?.message || '获取统计数据失败')
      }
    } catch (err) {
      console.error('获取复习统计失败:', err)
      error.value = err.message || '获取统计数据失败'
    } finally {
      loading.value = false
    }
  }

  // 清空数据（用于登出等场景）
  const clearStats = () => {
    stats.value = null
    error.value = null
  }

  // Getters: 从 state 派生的计算属性
  const totalToday = computed(() => {
    if (!stats.value) return 0
    // 动态总量 = 今日已复习(唯一) + 今日剩余待复习
    const reviewed = Number(stats.value?.todayReviewedUniqueCards ?? stats.value?.todayReviewedCards ?? 0)
    const pending = Number(stats.value?.todayPendingCards ?? 0)
    if (!Number.isNaN(reviewed) && !Number.isNaN(pending)) {
      return reviewed + pending
    }
    // 兜底：后端提供的初始到期或当前到期
    return stats.value.todayInitialDueCards ?? stats.value.todayDueCards ?? 0
  })

  const reviewedToday = computed(() => {
    if (!stats.value) return 0
    return stats.value.todayReviewedUniqueCards || 0
  })

  const completionRate = computed(() => {
    if (!stats.value) return 0
    const reviewed = Number(stats.value?.todayReviewedUniqueCards ?? stats.value?.todayReviewedCards ?? 0)
    const total = totalToday.value
    if (total > 0) return Math.min(100, Math.round((reviewed / total) * 100))
    return parseInt(stats.value.completionRate) || 0
  })

  const streakDays = computed(() => {
    if (!stats.value) return 0
    return stats.value.streakDays || 0
  })

  const pendingToday = computed(() => {
    if (!stats.value) return 0
    return stats.value.todayPendingCards || 0
  })

  return {
    // State
    stats,
    loading,
    error,
    
    // Actions
    fetchStats,
    clearStats,
    
    // Getters
    totalToday,
    reviewedToday,
    completionRate,
    streakDays,
    pendingToday
  }
})
