import { defineStore } from 'pinia'
import { userApi } from '@/common/api.js'

export const useUserStore = defineStore('user', {
  state: () => ({
    // 用户基本信息
    profile: null,
    isLoggedIn: false,
    
    // 用户偏好设置
    preferences: {
      theme: 'light',
      language: 'zh-CN',
      timerVisible: true,
      timerDisplayEnabled: true
    },
    
    // 生词本数据
    vocabulary: {
      global: new Set(), // 全局生词本
      byArticle: new Map() // 按文章分类的生词本
    },
    
    // 测验历史记录
    testHistory: new Map(), // articleId -> [results]
    
    // 进行中的答题记录
    inProgressAnswers: new Map(), // articleId -> answers
    
    // 用户数据加载状态
    loading: false,
    error: null,
    
    // 登录模态框控制
    showLoginModal: false
  }),

  getters: {
    username: (state) => state.profile?.username || '未登录',
    avatar: (state) => state.profile?.avatar || '/default-avatar.png',
    email: (state) => state.profile?.email || '',
    
    // 计算当前用户相关的本地存储键后缀
    storageSuffix: (state) => {
      return state.profile?.id ? `:${state.profile.id}` : ':guest'
    },
    
    // 获取指定文章的生词
    getArticleVocabulary: (state) => (articleId) => {
      const key = String(articleId)
      return state.vocabulary.byArticle.get(key) || new Set()
    },
    
    // 获取指定文章的测验历史
    getTestHistory: (state) => (articleId) => {
      const key = String(articleId)
      return state.testHistory.get(key) || []
    },
    
    // 获取指定文章的最新测验结果
    getLatestTestResult: (state) => (articleId) => {
      const key = String(articleId)
      const history = state.testHistory.get(key) || []
      return history[history.length - 1] || null
    },
    
    // 获取指定文章的进行中答题记录
    getInProgressAnswers: (state) => (articleId) => {
      const key = String(articleId)
      return state.inProgressAnswers.get(key) || {}
    }
  },

  actions: {
    // 用户登录
    async login(username, password) {
      this.loading = true
      this.error = null
      
      try {
        const response = await userApi.login(username, password)
        
        if (response.data.success) {
          this.profile = response.data.user
          this.isLoggedIn = true
          this.error = null
          
          // 保存token到本地存储作为备用
          if (response.data.token) {
            uni.setStorageSync('auth_token', response.data.token)
          }
          
          // 登录成功后按用户加载本地数据，再与服务端同步
          this.loadFromLocalStorage()
          try {
            await this.syncTestHistoryFromServer()
          } catch (e) {
            console.warn('同步测验历史失败', e)
          }
          
          return true
        } else {
          this.error = response.data.message || '登录失败'
          return false
        }
      } catch (error) {
        console.error('登录请求失败:', error)
        this.error = error.response?.data?.message || '登录失败，请稍后重试'
        return false
      } finally {
        this.loading = false
      }
    },

    // 设置用户资料
    setProfile(profile) {
      this.profile = profile
      this.isLoggedIn = !!profile
    },

    // 用户登出
    async logout() {
      const uid = this.profile?.id
      try {
        await userApi.logout()
      } catch (error) {
        console.error('登出请求失败:', error)
      }
      
      // 清空本地状态（先留住 uid 再置空）
      this.isLoggedIn = false
      this.error = null
      
      // 清空token
      uni.removeStorageSync('auth_token')
      
      // 清空用户相关数据
      this.vocabulary.global.clear()
      this.vocabulary.byArticle.clear()
      this.testHistory.clear()
      this.inProgressAnswers.clear()
      
      // 清掉持久化（兼容老键名和带 uid 的新键名）
      if (uid) {
        uni.removeStorageSync(`globalVocabulary:${uid}`)
        uni.removeStorageSync(`articleVocabulary:${uid}`)
        uni.removeStorageSync(`testHistory:${uid}`)
        uni.removeStorageSync(`inProgressAnswers:${uid}`)
      }
      uni.removeStorageSync('globalVocabulary')
      uni.removeStorageSync('articleVocabulary')
      uni.removeStorageSync('testHistory')
      uni.removeStorageSync('inProgressAnswers')
      
      // 清空复习统计数据（需要导入复习store）
      try {
        const { useReviewStore } = await import('@/stores/review.js')
        const reviewStore = useReviewStore()
        reviewStore.clearStats?.()
      } catch (e) {
        console.warn('清空复习统计失败:', e)
      }
      
      this.profile = null
    },

    // 验证当前登录状态
    async verifyAuth() {
      const token = uni.getStorageSync('auth_token')
      if (!token) {
        return false
      }
      
      try {
        const response = await userApi.verify(token)
        
        if (response.data.success) {
          // 获取完整用户信息
          const userResponse = await userApi.me(token)
          
          if (userResponse.data.success) {
            this.profile = userResponse.data.user
            this.isLoggedIn = true
            return true
          }
        }
      } catch (error) {
        console.error('验证登录状态失败:', error)
        // 清空无效token
        uni.removeStorageSync('auth_token')
      }
      
      return false
    },

    // 更新用户偏好设置
    updatePreferences(newPreferences) {
      this.preferences = { ...this.preferences, ...newPreferences }
      this.saveToLocalStorage()
    },

    // 添加单词到生词本
    addWordToVocabulary(word, articleId = null) {
      const normalizedWord = word.toLowerCase().trim()
      
      // 添加到全局生词本
      this.vocabulary.global.add(normalizedWord)
      
      // 如果指定了文章ID，也添加到文章专属生词本
      if (articleId) {
        const key = String(articleId)
        if (!this.vocabulary.byArticle.has(key)) {
          this.vocabulary.byArticle.set(key, new Set())
        }
        this.vocabulary.byArticle.get(key).add(normalizedWord)
      }
      
      this.saveToLocalStorage()
    },

    // 从生词本移除单词
    removeWordFromVocabulary(word, articleId = null) {
      const normalizedWord = word.toLowerCase().trim()
      
      if (articleId) {
        // 从指定文章的生词本中移除
        const key = String(articleId)
        const articleVocab = this.vocabulary.byArticle.get(key)
        if (articleVocab) {
          articleVocab.delete(normalizedWord)
        }
      } else {
        // 从全局生词本中移除
        this.vocabulary.global.delete(normalizedWord)
      }
      
      this.saveToLocalStorage()
    },

    // 保存测验结果
    async saveTestResult(articleId, result) {
      const key = String(articleId)
      if (!this.testHistory.has(key)) {
        this.testHistory.set(key, [])
      }
      
      const history = this.testHistory.get(key)
      const resultWithTimestamp = {
        ...result,
        timestamp: new Date().toISOString()
      }
      history.push(resultWithTimestamp)
      
      // 清除该文章的进行中答题记录
      this.inProgressAnswers.delete(key)
      
      this.saveToLocalStorage()
      
      // 已登录则同步到服务端
      if (this.isLoggedIn) {
        try {
          await userApi.saveTestResult({ articleId, ...resultWithTimestamp })
        } catch (e) {
          console.warn('保存测验结果到服务端失败', e)
        }
      }
    },

    // 保存进行中的答题记录
    saveInProgressAnswers(articleId, answers) {
      const key = String(articleId)
      this.inProgressAnswers.set(key, answers)
      this.saveToLocalStorage()
    },

    // 清除指定文章的测验历史
    clearTestHistory(articleId) {
      const key = String(articleId)
      this.testHistory.delete(key)
      this.inProgressAnswers.delete(key)
      this.saveToLocalStorage()
    },

    // 从本地存储加载用户数据
    loadFromLocalStorage() {
      try {
        const suffix = this.storageSuffix
        
        // 加载偏好设置（可保持全局）
        const preferences = uni.getStorageSync('userPreferences')
        if (preferences) {
          const parsedPreferences = typeof preferences === 'string' ? JSON.parse(preferences) : preferences
          this.preferences = { ...this.preferences, ...parsedPreferences }
        }
        
        // 加载全局生词本（按用户隔离）
        const globalVocab = uni.getStorageSync(`globalVocabulary${suffix}`)
        if (globalVocab) {
          const words = typeof globalVocab === 'string' ? JSON.parse(globalVocab) : globalVocab
          this.vocabulary.global = new Set(words)
        }
        
        // 加载文章生词本（按用户隔离）
        const articleVocab = uni.getStorageSync(`articleVocabulary${suffix}`)
        if (articleVocab) {
          const vocabData = typeof articleVocab === 'string' ? JSON.parse(articleVocab) : articleVocab
          Object.entries(vocabData).forEach(([articleId, words]) => {
            const key = String(articleId)
            this.vocabulary.byArticle.set(key, new Set(words))
          })
        }
        
        // 加载测验历史（按用户隔离）
        const testHistory = uni.getStorageSync(`testHistory${suffix}`)
        if (testHistory) {
          const historyData = typeof testHistory === 'string' ? JSON.parse(testHistory) : testHistory
          // 先清空，统一按字符串键合并再写入
          this.testHistory.clear()
          Object.entries(historyData).forEach(([articleId, results]) => {
            const key = String(articleId)
            const existingResults = this.testHistory.get(key) || []
            const newResults = Array.isArray(results) ? results : []
            this.testHistory.set(key, existingResults.concat(newResults))
          })
        }

        // 归一化进行中答题记录键（按用户隔离）
        const inProgress = uni.getStorageSync(`inProgressAnswers${suffix}`)
        if (inProgress) {
          const inProgData = typeof inProgress === 'string' ? JSON.parse(inProgress) : inProgress
          this.inProgressAnswers.clear()
          Object.entries(inProgData).forEach(([articleId, answers]) => {
            const key = String(articleId)
            this.inProgressAnswers.set(key, answers || {})
          })
        }
        
        console.log('用户数据从本地存储加载完成')
      } catch (error) {
        console.error('从本地存储加载用户数据失败:', error)
      }
    },

    // 保存用户数据到本地存储
    saveToLocalStorage() {
      try {
        const suffix = this.storageSuffix
        
        // 保存偏好设置（可保持全局）
        uni.setStorageSync('userPreferences', this.preferences)
        
        // 保存全局生词本（按用户隔离）
        uni.setStorageSync(`globalVocabulary${suffix}`, [...this.vocabulary.global])
        
        // 保存文章生词本（按用户隔离）
        const articleVocabData = {}
        this.vocabulary.byArticle.forEach((words, articleId) => {
          articleVocabData[articleId] = [...words]
        })
        uni.setStorageSync(`articleVocabulary${suffix}`, articleVocabData)
        
        // 保存测验历史（按用户隔离）
        const testHistoryData = {}
        this.testHistory.forEach((results, articleId) => {
          testHistoryData[articleId] = results
        })
        uni.setStorageSync(`testHistory${suffix}`, testHistoryData)
        
        // 保存进行中的答题记录（按用户隔离）
        const inProgressData = {}
        this.inProgressAnswers.forEach((answers, articleId) => {
          inProgressData[articleId] = answers
        })
        uni.setStorageSync(`inProgressAnswers${suffix}`, inProgressData)
        
      } catch (error) {
        console.error('保存用户数据到本地存储失败:', error)
      }
    },

    // 显示登录模态框
    showLoginModalAction() {
      this.showLoginModal = true
    },
    
    // 隐藏登录模态框
    hideLoginModal() {
      this.showLoginModal = false
    },

    // 从服务端同步当前用户的测验历史
    async syncTestHistoryFromServer() {
      if (!this.isLoggedIn) return
      
      try {
        const res = await userApi.getTestHistory()
        // 后端返回 { success, data: { results: [...], pagination: {...} } } 或 { success, data: [...] }
        const rows = res.data?.data?.results || res.data?.data || []
        
        // 先清空再重建
        this.testHistory.clear()
        
        // 按文章分组；并把 createdAt 规范化为 timestamp，便于统计页使用
        const grouped = {}
        rows.forEach((r) => {
          const aid = String(r.articleId ?? r.article?.id ?? r.article_id ?? '')
          if (!aid) return
          if (!grouped[aid]) grouped[aid] = []
          grouped[aid].push({
            articleId: r.articleId ?? r.article?.id ?? r.article_id,
            totalQuestions: r.totalQuestions ?? r.total_questions,
            correctCount: r.correctCount ?? r.correct_count,
            scorePercentage: r.scorePercentage ?? r.score_percentage,
            timeSpentSeconds: r.timeSpentSeconds ?? r.time_spent_seconds ?? r.timeSpent ?? 0,
            // 统一一个时间字段名，统计页直接用 timestamp
            timestamp: r.createdAt ?? r.created_at ?? r.timestamp
          })
        })
        
        Object.entries(grouped).forEach(([aid, arr]) => {
          this.testHistory.set(aid, Array.isArray(arr) ? arr : [])
        })
        
        this.saveToLocalStorage()
        console.log('从服务端同步测验历史完成')
      } catch (error) {
        console.error('从服务端同步测验历史失败:', error)
        throw error
      }
    },

    // 初始化用户store
    async initialize() {
      // 先验证拿到 profile.id，再按用户加载本地数据
      await this.verifyAuth()
      this.loadFromLocalStorage()
    }
  }
})
