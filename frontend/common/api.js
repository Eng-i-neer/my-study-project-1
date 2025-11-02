// API 基础配置
import { API_BASE_URL } from '@/common/config.js'

// 创建基础的 uni.request 封装
const apiRequest = (endpoint, { method = 'GET', data, header = {} } = {}) => {
  return new Promise((resolve, reject) => {
    const url = `${API_BASE_URL}${endpoint}`
    
    const defaultHeader = {
      'Content-Type': 'application/json',
      ...header
    }
    
    // 添加 token 到请求头
    const token = uni.getStorageSync('auth_token')
    if (token) {
      defaultHeader.Authorization = `Bearer ${token}`
    }
    
    uni.request({
      url,
      method,
      data,
      header: defaultHeader,
      withCredentials: false,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ data: res.data, status: res.statusCode })
        } else {
          reject(new Error(`HTTP error! status: ${res.statusCode}`))
        }
      },
      fail: (error) => {
        console.error(`API request failed: ${endpoint}`, error)
        reject(error)
      }
    })
  })
}

// 文章相关 API
export const articlesApi = {
  // 获取所有分类
  getCategories: () => apiRequest('/articles/categories'),
  
  // 获取所有文章
  getArticles: () => apiRequest('/articles'),
  
  // 获取指定文章详情
  getArticle: (id) => apiRequest(`/articles/${id}`),
  
  // 根据分类获取文章（使用 querystring，避免 GET+data 的兼容问题）
  getArticlesByCategory: (categoryKey, year = null) => {
    const q = [`categoryKey=${encodeURIComponent(categoryKey)}`]
    if (year !== null && year !== undefined) q.push(`year=${encodeURIComponent(year)}`)
    const qs = q.length ? `?${q.join('&')}` : ''
    return apiRequest(`/articles/by-category${qs}`, { method: 'GET' })
  },
  
  // 更新文章内容 (管理端)
  updateArticleContent: (id, content) => apiRequest(`/articles/${id}/content`, {
    method: 'PUT',
    data: { content }
  }),
  
  // 创建标注
  createAnnotation: (data) => apiRequest('/articles/annotations', {
    method: 'POST',
    data
  }),
  
  // 删除标注
  deleteAnnotation: (id) => apiRequest(`/articles/annotations/${id}`, {
    method: 'DELETE'
  }),
  
  // 获取文章标注
  getArticleAnnotations: (articleId) => apiRequest(`/articles/${articleId}/annotations`)
}

// 用户相关 API
export const userApi = {
  // 用户登录
  login: (username, password) => apiRequest('/auth/login', {
    method: 'POST',
    data: { username, password }
  }),
  
  // 用户登出
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
  
  // 验证token
  verify: (token) => apiRequest('/auth/verify', {
    header: { Authorization: `Bearer ${token}` }
  }),
  
  // 获取用户信息
  me: (token) => apiRequest('/auth/me', {
    header: { Authorization: `Bearer ${token}` }
  }),
  
  // 获取用户信息
  getProfile: (userId) => apiRequest(`/users/${userId}`),
  
  // 更新用户信息
  updateProfile: (userId, data) => apiRequest(`/users/${userId}`, {
    method: 'PUT',
    data
  }),
  
  // 保存测验结果（使用 me 路径，token 决定用户）
  saveTestResult: (result) => apiRequest('/users/me/test-results', {
    method: 'POST',
    data: result
  }),
  
  // 获取测验历史
  getTestHistory: (params = {}) => apiRequest('/users/me/test-results', { method: 'GET', data: params }),
  
  // 保存生词本
  saveVocabulary: (userId, vocabulary) => apiRequest(`/users/${userId}/vocabulary`, {
    method: 'POST',
    data: vocabulary
  }),
  
  // 获取生词本
  getVocabulary: (userId) => apiRequest(`/users/${userId}/vocabulary`),
  
  // 华为 OAuth 登录
  oauthHuawei: (payload) => apiRequest('/auth/oauth/huawei', {
    method: 'POST',
    data: payload
  })
}

// FSRS 相关 API
export const fsrsApi = {
  // 获取今日需要复习的卡片
  getTodayCards: () => apiRequest('/fsrs/today'),
  
  // 提交复习结果
  submitReview: (data) => apiRequest('/fsrs/review', {
    method: 'POST',
    data
  }),
  
  // 获取复习统计信息
  getStats: () => apiRequest('/fsrs/stats'),
  
  // 获取复习历史
  getHistory: (params = {}) => apiRequest('/fsrs/history', {
    method: 'GET',
    data: params
  }),
  
  // 获取即将到期的卡片
  getUpcoming: (params = {}) => apiRequest('/fsrs/upcoming', {
    method: 'GET',
    data: params
  })
}

// 统计 API
export const statsApi = {
  getOverview: () => apiRequest('/stats/overview')
}

export default {
  articles: articlesApi,
  user: userApi,
  fsrs: fsrsApi,
  stats: statsApi
}
