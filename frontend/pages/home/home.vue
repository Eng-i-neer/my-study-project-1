<template>
  <view class="app-shell">
    <!-- Sidebar -->
    <Sidebar :open="sidebarOpen" @close="closeSidebar" @width-change="handleSidebarWidthChange" />

    <!-- 移动端遮罩 -->
    <view v-if="sidebarOpen && isMobile" class="sidebar-overlay" @click="closeSidebar"></view>

    <!-- 页面主体，桌面端侧边栏打开时让出左侧空间 -->
    <view class="home-page" :class="{ 'with-sidebar': !isMobile && sidebarOpen }" :style="mainContentStyle">
      <view class="welcome-container">
        <view class="welcome-content">
          <view class="welcome-icon">
            <text class="icon-text">📚</text>
          </view>

          <text class="h1">欢迎使用考研英语阅读理解平台</text>

          <text class="welcome-description">
            这是一个专为考研英语准备的阅读理解学习平台，提供历年真题、智能测验和学习记录功能。
          </text>

          <view class="features-grid">
            <view class="feature-card">
              <view class="feature-icon">
                <text class="icon-text">🏆</text>
              </view>
              <text class="h3">历年真题</text>
              <text class="p">收录考研英语一、英语二历年阅读理解真题</text>
            </view>

            <view class="feature-card">
              <view class="feature-icon">
                <text class="icon-text">🌐</text>
              </view>
              <text class="h3">双语对照</text>
              <text class="p">提供中英文对照翻译，帮助理解文章内容</text>
            </view>

            <view class="feature-card">
              <view class="feature-icon">
                <text class="icon-text">⭐</text>
              </view>
              <text class="h3">生词标记</text>
              <text class="p">标记生词并建立个人词汇本，提升词汇量</text>
            </view>

            <view class="feature-card">
              <view class="feature-icon">
                <text class="icon-text">📊</text>
              </view>
              <text class="h3">学习统计</text>
              <text class="p">记录学习进度和测验成绩，追踪提升效果</text>
            </view>
          </view>

          <view class="action-buttons">
            <button class="button primary-button large-button" @click="startReading">
              <text class="button-text">▶️ 开始学习</text>
            </button>

            <button class="button review-button large-button" @click="startReview">
              <text class="button-text">🔄 复习练习</text>
            </button>

            <button class="button large-button" @click="viewStats">
              <text class="button-text">📈 查看统计</text>
            </button>

            <!-- <button class="button large-button" @click="goToHuaweiTest">
              <text class="button-text">🧪 华为登录测试</text>
            </button> -->
          </view>

          <!-- 华为登录功能（仅在设备支持时显示） -->
          <!-- <view v-if="hasHuaweiOauth" class="huawei-login-section">
            <button class="button review-button large-button" @click="loginHuawei">
              <text class="button-text">🔑 华为账号登录</text>
            </button>

            <!-- 开发调试按钮 -->
            <!-- 
            <view class="debug-buttons">
              <button class="button debug-button" @click="getProviderSync">
                <text class="button-text">getProviderSync</text>
              </button>
              <button class="button debug-button" @click="loginHuawei">
                <text class="button-text">login</text>
              </button>
              <button class="button debug-button" @click="getUserInfoHuawei">
                <text class="button-text">getUserInfo</text>
              </button>
            </view>
            -->
          <!-- </view> -->

          <view class="quick-stats" v-if="stats.totalArticles > 0 || stats.completedTests > 0 || stats.vocabularyCount > 0">
            <text class="h3 h3-primary">学习概况</text>
            <view class="stats-grid">
              <view class="stat-item">
                <text class="stat-number">{{ stats.totalArticles }}</text>
                <text class="stat-label">篇文章</text>
              </view>
              <view class="stat-item">
                <text class="stat-number">{{ stats.completedTests }}</text>
                <text class="stat-label">已完成测验</text>
              </view>
              <view class="stat-item">
                <text class="stat-number">{{ stats.vocabularyCount }}</text>
                <text class="stat-label">生词数量</text>
              </view>
              <view class="stat-item">
                <text class="stat-number">{{ stats.averageScore }}%</text>
                <text class="stat-label">平均得分率</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 浮动开关按钮（移动端友好） -->
    <view class="sidebar-fab" @click="toggleSidebar">
      <text class="fab-icon">☰</text>
    </view>

    <!-- 用户登录状态 -->
    <UserStatus />
  </view>
</template>

<script>
import Sidebar from '@/components/Sidebar.vue'
import UserStatus from '@/components/UserStatus.vue'
import { useArticlesStore } from '@/stores/articles.js'
import { useUserStore } from '@/stores/user.js'
import { userApi } from '@/common/api.js'

export default {
  components: { 
    Sidebar,
    UserStatus
  },
  
  data() {
    return {
      sidebarOpen: true,
      isMobile: false,
      sidebarWidth: 300, // 与 Sidebar 组件的初始值保持一致
      hasHuaweiOauth: false // 是否支持华为 OAuth
    }
  },
  
  computed: {
    // 计算主内容区域的样式
    mainContentStyle() {
      if (this.isMobile || !this.sidebarOpen) {
        return {}
      }
      return {
        marginLeft: this.sidebarWidth + 'px',
        width: `calc(100% - ${this.sidebarWidth}px)`
      }
    },
    
    stats() {
      const articlesStore = useArticlesStore()
      const userStore = useUserStore()

      // 文章总数 - 基于 articlesStore.allArticles
      const totalArticles = articlesStore.allArticles.length

      // 生词数量 - 基于用户标记的单词数（全局生词本）
      const vocabularyCount = userStore.vocabulary.global.size

      // 已完成测验数和平均得分 - 基于 testHistory
      let completedTests = 0
      let totalScore = 0
      let scoredArticles = 0

      // 遍历测验历史，以每篇文章的最新成绩计入平均分
      userStore.testHistory.forEach((results) => {
        if (Array.isArray(results) && results.length > 0) {
          completedTests += 1 // 至少做过一次测验的文章数（去重）
          
          // 取最新的测验结果
          const latestResult = results[results.length - 1]
          if (latestResult && typeof latestResult.scorePercentage === 'number') {
            totalScore += latestResult.scorePercentage
            scoredArticles += 1
          }
        }
      })

      const averageScore = scoredArticles > 0 ? Math.round(totalScore / scoredArticles) : 0

      return {
        totalArticles,
        completedTests,
        vocabularyCount,
        averageScore
      }
    }
  },
  
  onLoad() {
    // 检测屏幕尺寸
    const info = uni.getSystemInfoSync()
    this.isMobile = info.windowWidth <= 768
    
    // 移动端默认关闭侧边栏
    if (this.isMobile) {
      this.sidebarOpen = false
    }
    
    // 恢复侧边栏宽度设置
    try {
      const savedWidth = uni.getStorageSync('sidebar.widthPx')
      if (savedWidth) {
        this.sidebarWidth = Number(savedWidth)
      }
    } catch (e) {
      console.warn('恢复侧边栏宽度失败:', e)
    }
    
    // 初始化用户登录状态
    const userStore = useUserStore()
    userStore.initialize().catch(() => {})
    
    // 探测是否有 huawei 提供方
    this.getProviderSync()
    
    this.initializeData()
  },
  
  methods: {
    toggleSidebar() {
      this.sidebarOpen = !this.sidebarOpen
    },
    
    closeSidebar() {
      this.sidebarOpen = false
    },
    
    handleSidebarWidthChange(newWidth) {
      this.sidebarWidth = newWidth
    },
    
    
    async initializeData() {
      try {
        // 确保文章数据已加载，统计会通过 computed 自动更新
        const articlesStore = useArticlesStore()
        if (!articlesStore.allArticles.length) {
          await Promise.all([
            articlesStore.fetchCategories(),
            articlesStore.fetchAllArticles()
          ])
        }
        console.log('数据初始化完成，文章数:', articlesStore.allArticles.length)
      } catch (error) {
        console.warn('初始化文章数据失败:', error)
        // 即使初始化失败，也不阻止应用启动，统计会显示 0
      }
    },
    
    async startReading() {
      console.log('开始学习')
      
      // 1) 优先跳转到上次阅读
      try {
        const lastId = uni.getStorageSync('sidebar.lastArticleId')
        if (lastId) {
          uni.navigateTo({ url: `/pages/article/detail?id=${lastId}` })
          return
        }
      } catch (e) {
        console.warn('获取上次阅读文章失败:', e)
      }

      // 2) 初始化文章数据（如首次进入）
      const store = useArticlesStore()
      if (!store.allArticles.length) {
        try {
          await Promise.all([
            store.fetchCategories(),
            store.fetchAllArticles()
          ])
        } catch (e) {
          console.warn('初始化文章数据失败:', e)
        }
      }

      // 3) 选择第一篇可用文章（优先层级结构）
      let targetId = ''
      
      if (store.hierarchicalCategories?.length) {
        const root = store.hierarchicalCategories[0]
        const child = root?.children?.[0]
        const firstArticle = child?.articles?.[0]
        targetId = firstArticle?.id
      }
      if (!targetId && store.allArticles.length) {
        targetId = store.allArticles[0].id
      }

      // 确保 targetId 是字符串
      if (targetId) {
        targetId = String(targetId)
        uni.navigateTo({ url: `/pages/article/detail?id=${targetId}` })
      } else {
        uni.showToast({ title: '暂无文章可学习', icon: 'none' })
      }
    },
    
    startReview() {
      console.log('开始复习练习')
      uni.navigateTo({ url: '/pages/review/review' })
    },
    
    viewStats() {
      uni.navigateTo({ url: '/pages/stats/overview' })
    },

    goToHuaweiTest() {
      uni.navigateTo({ url: '/pages/test/huawei-login' })
    },
    
    // 华为登录相关方法
    getProviderSync() {
      try {
        const provider = uni.getProviderSync({ service: 'oauth' })
        console.log('provider :>> ' + JSON.stringify(provider))

        let list = []
        if (Array.isArray(provider)) {
          list = provider
        } else if (provider && typeof provider === 'object') {
          if (Array.isArray(provider.providerIds)) {
            list = provider.providerIds
          } else if (Array.isArray(provider.oauth)) {
            list = provider.oauth
          } else if (Array.isArray(provider.provider)) {
            list = provider.provider
          } else if (Array.isArray(provider.providerObjects)) {
            list = provider.providerObjects.map(o => o && o.id).filter(Boolean)
          }
        }

        console.log('parsed providers:', JSON.stringify(list))
        this.hasHuaweiOauth = Array.isArray(list) && list.includes('huawei')
      } catch (e) {
        console.log('getProviderSync error:', e)
        this.hasHuaweiOauth = false
      }
    },

    loginHuawei() {
      uni.login({
        provider: 'huawei',
        success: (res) => {
          console.log('login success: ' + JSON.stringify(res))
          // 登录成功后继续拉取用户信息
          this.getUserInfoHuawei()
        },
        fail: (err) => {
          console.log('login fail: ' + JSON.stringify(err))
          uni.showToast({ title: '华为登录失败', icon: 'none' })
        }
      })
    },

    getUserInfoHuawei() {
      uni.getUserInfo({
        provider: 'huawei',
        success: async (res) => {
          console.log('getUserInfo: ' + JSON.stringify(res))
          const userStore = useUserStore()
          const info = res.userInfo || {}
          const auth = res.authResult || {}

          try {
            const resp = await userApi.oauthHuawei({
              openId: auth.openId || auth.openid,
              unionId: auth.unionId || auth.unionid,
              displayName: info.displayName || info.nickName || info.name,
              email: info.email || '',
              avatarUri: info.avatarUri || info.avatarUrl || info.headimgurl || ''
            })

            if (resp.data && resp.data.success) {
              userStore.setProfile(resp.data.user)
              if (resp.data.token) {
                uni.setStorageSync('auth_token', resp.data.token)
              }
              uni.showToast({ title: '华为登录成功', icon: 'success' })
            } else {
              uni.showToast({ title: resp.data?.message || '登录失败', icon: 'none' })
            }
          } catch (e) {
            console.log('oauthHuawei error:', e)
            uni.showToast({ title: '登录失败，请稍后重试', icon: 'none' })
          }
        },
        fail: (err) => {
          console.log('getUserInfo fail: ' + JSON.stringify(err))
          uni.showToast({ title: '获取用户信息失败', icon: 'none' })
        }
      })
    }
  }
}
</script>

<style scoped>
/* 应用外壳 */
.app-shell { 
  min-height: 100vh; 
  position: relative;
}

/* 桌面端侧边栏打开时，主体右移腾出空间（现在通过动态样式控制） */
.home-page.with-sidebar { 
  transition: margin-left 0.3s ease, width 0.3s ease;
}

/* 移动端遮罩 */
.sidebar-overlay {
  position: fixed; 
  left: 0; 
  top: 0; 
  right: 0; 
  bottom: 0;
  background: rgba(0,0,0,.45);
  z-index: 999;
}

/* 浮动开关按钮 */
.sidebar-fab {
  position: fixed; 
  right: 30rpx; 
  bottom: 120rpx; /* 避免与登录按钮重叠 */
  width: 100rpx; 
  height: 100rpx; 
  border-radius: 50%;
  background: #3b82f6; 
  color: #fff;
  display: flex; 
  align-items: center; 
  justify-content: center;
  z-index: 1001;
  box-shadow: 0 8rpx 20rpx rgba(0,0,0,.15);
  transition: all 0.3s ease;
}

.sidebar-fab:hover {
  background: #2563eb;
  transform: scale(1.1);
}

.fab-icon {
  font-size: 40rpx;
  color: white;
  font-weight: bold;
}

/* 原有首页样式 */
.home-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20rpx;
  background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
  transition: margin-left 0.3s ease;
}

.welcome-container {
  max-width: 95%;
  width: 100%;
  padding: 0 40rpx;
}

.welcome-content {
  text-align: center;
  background: white;
  border-radius: 24rpx;
  padding: 80rpx 60rpx;
  box-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.08);
}

.welcome-icon {
  margin-bottom: 50rpx;
}

.icon-text {
  font-size: 100rpx;
  line-height: 1;
}

.h1 {
  font-size: 48rpx;
  color: #1f2937;
  margin-bottom: 40rpx;
  font-weight: 700;
  display: block;
}

.welcome-description {
  font-size: 30rpx;
  color: #6b7280;
  margin-bottom: 80rpx;
  max-width: 900rpx;
  margin-left: auto;
  margin-right: auto;
  line-height: 1.6;
  display: block;
}

.features-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400rpx, 1fr));
  gap: 40rpx;
  margin-bottom: 80rpx;
}

.feature-card {
  background: #f8f9fa;
  padding: 50rpx 30rpx;
  border-radius: 20rpx;
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}

.feature-card:hover {
  transform: translateY(-10rpx);
  box-shadow: 0 20rpx 50rpx rgba(0, 0, 0, 0.1);
}

.feature-icon {
  margin-bottom: 40rpx;
}

.feature-icon .icon-text {
  font-size: 96rpx;
}

.h3 {
  font-size: 36rpx;
  color: #1f2937;
  margin-bottom: 30rpx;
  font-weight: 600;
  display: block;
}

.p {
  color: #6b7280;
  line-height: 1.5;
  font-size: 28rpx;
  display: block;
}

.action-buttons {
  display: flex;
  gap: 30rpx;
  justify-content: center;
  margin-bottom: 80rpx;
  flex-wrap: wrap;
}

.large-button {
  padding: 24rpx 48rpx;
  font-size: 30rpx;
  font-weight: 600;
  border-radius: 80rpx;
  min-width: 280rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  transition: all 0.3s ease;
}

.primary-button {
  background: #3b82f6;
  color: #fff;
}

.primary-button:hover {
  background: #2563eb;
  transform: translateY(-4rpx);
}

.review-button {
  background: #10b981;
  color: #fff;
  border: 2rpx solid #10b981;
}

.review-button:hover {
  background: #059669;
  transform: translateY(-4rpx);
}

.button {
  background: #fff;
  color: #3b82f6;
  border: 2rpx solid #3b82f6;
}

.button:hover {
  background: #3b82f6;
  color: #fff;
  transform: translateY(-4rpx);
}

.button-text {
  font-size: 32rpx;
  font-weight: 600;
}

.quick-stats {
  background: #f8f9fa;
  border-radius: 20rpx;
  padding: 50rpx;
  margin-top: 50rpx;
  border: 1rpx solid #e9ecef;
}

.h3-primary {
  color: #3b82f6;
  font-size: 36rpx;
  margin-bottom: 40rpx;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200rpx, 1fr));
  gap: 30rpx;
}

.stat-item {
  text-align: center;
}

.stat-number {
  display: block;
  font-size: 60rpx;
  font-weight: bold;
  color: #3b82f6;
  margin-bottom: 12rpx;
}

.stat-label {
  display: block;
  font-size: 28rpx;
  color: #6b7280;
}

/* 华为登录相关样式 */
.huawei-login-section {
  margin-top: 30rpx;
  text-align: center;
}

.debug-buttons {
  margin-top: 20rpx;
  display: flex;
  gap: 20rpx;
  justify-content: center;
  flex-wrap: wrap;
}

.debug-button {
  padding: 16rpx 32rpx;
  font-size: 24rpx;
  font-weight: 500;
  border-radius: 60rpx;
  min-width: 200rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  transition: all 0.3s ease;
  background: #f3f4f6;
  color: #6b7280;
}

.debug-button:hover {
  background: #e5e7eb;
  color: #374151;
  transform: translateY(-2rpx);
}

/* 响应式设计 */
@media (max-width: 768px) {
  .home-page.with-sidebar {
    margin-left: 0; /* 移动端不需要让出空间 */
  }
  
  .home-page {
    padding: 15rpx;
    min-height: calc(100vh - 60rpx);
  }
  
  .welcome-container {
    max-width: 100%;
    padding: 0 20rpx;
  }
  
  .welcome-content {
    padding: 60rpx 30rpx;
    border-radius: 20rpx;
  }
  
  .h1 {
    font-size: 42rpx;
    margin-bottom: 30rpx;
  }
  
  .welcome-description {
    font-size: 28rpx;
    margin-bottom: 60rpx;
  }
  
  .features-grid {
    grid-template-columns: 1fr;
    gap: 30rpx;
    margin-bottom: 60rpx;
  }
  
  .feature-card {
    padding: 40rpx 25rpx;
  }
  
  .action-buttons {
    gap: 20rpx;
    flex-direction: column;
    align-items: center;
  }
  
  .large-button {
    width: 100%;
    max-width: 400rpx;
    min-width: auto;
    padding: 20rpx 40rpx;
    font-size: 28rpx;
  }
  
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 30rpx;
  }
  
  .debug-buttons {
    flex-direction: column;
    align-items: center;
  }
  
  .debug-button {
    width: 100%;
    max-width: 300rpx;
    min-width: auto;
    padding: 14rpx 28rpx;
    font-size: 22rpx;
  }
}

@media (max-width: 480px) {
  .home-page {
    padding: 10rpx;
  }
  
  .welcome-container {
    padding: 0 10rpx;
  }
  
  .welcome-content {
    padding: 50rpx 25rpx;
    border-radius: 16rpx;
  }
  
  .h1 {
    font-size: 38rpx;
  }
  
  .welcome-description {
    font-size: 26rpx;
    margin-bottom: 50rpx;
  }
  
  .features-grid {
    gap: 25rpx;
    margin-bottom: 50rpx;
  }
  
  .feature-card {
    padding: 35rpx 20rpx;
    border-radius: 16rpx;
  }
  
  .feature-icon .icon-text {
    font-size: 80rpx;
  }
  
  .h3 {
    font-size: 32rpx;
    margin-bottom: 25rpx;
  }
  
  .p {
    font-size: 26rpx;
  }
  
  .large-button {
    padding: 18rpx 35rpx;
    font-size: 26rpx;
    max-width: 350rpx;
  }
  
  .stats-grid {
    grid-template-columns: 1fr;
    gap: 25rpx;
  }
  
  .stat-number {
    font-size: 56rpx;
  }
  
  .stat-label {
    font-size: 26rpx;
  }
  
  .debug-button {
    max-width: 280rpx;
    padding: 12rpx 24rpx;
    font-size: 20rpx;
  }
}
</style>