<template>
  <view 
    class="sidebar"
    :class="{ collapsed: !open, 'sidebar-show': open, resizing: resizing }"
    :style="computedSidebarStyle"
  >
    <view class="sidebar-header">
      <text class="sidebar-title">功能区</text>
      <view 
        class="close-sidebar-btn"
        @click="$emit('close')"
      >
        <text class="close-icon">✕</text>
      </view>
    </view>
    
    <!-- 功能导航 -->
    <view class="sidebar-navigation">
      <view 
        class="nav-item"
        :class="{ active: currentPage === 'home' }"
        @click="navigateToHome"
      >
        <text class="nav-icon">🏠</text>
        <text class="nav-text">首页</text>
      </view>
      
      <view 
        class="nav-item"
        :class="{ active: currentPage === 'review' }"
        @click="navigateToReview"
      >
        <text class="nav-icon">🧠</text>
        <text class="nav-text">复习练习</text>
        <view class="nav-badge" v-if="(pendingToday || 0) > 0">
          <text class="badge-text">{{ pendingToday }}</text>
        </view>
      </view>
      
      <view 
        class="nav-item"
        :class="{ active: currentPage === 'stats' }"
        @click="navigateToStats"
      >
        <text class="nav-icon">📊</text>
        <text class="nav-text">查看统计</text>
      </view>
    </view>
    
    <view class="sidebar-divider"></view>
    
    <!-- 文章列表 -->
    <scroll-view class="article-scroll" scroll-y="true">
      <view class="article-list">
        <view v-for="category in sidebarStructure" :key="category.categoryKey" class="category-section">
          <!-- 主分类标题 (英语一/英语二) -->
          <view 
            class="article-category-title"
            :class="{ expanded: expandedCategories[category.categoryKey] }"
            @click="toggleCategory(category.categoryKey)"
          >
            <text class="category-text">{{ category.title }}</text>
            <text class="chevron-icon" :class="{ rotated: expandedCategories[category.categoryKey] }">‹</text>
          </view>
          
          <!-- 层级结构：子分类列表（年份或其他分组） -->
          <view 
            class="nested-article-list"
            :class="{ open: expandedCategories[category.categoryKey] }"
            v-if="category.children && category.children.length > 0"
          >
            <view v-for="childCategory in category.children" :key="`${category.categoryKey}-${childCategory.id}`" class="child-category">
              <!-- 子分类标题 -->
              <view 
                class="article-category-title level-2"
                :class="{ 
                  expanded: expandedChildren[`${category.categoryKey}-${childCategory.id}`]
                }"
                @click="toggleChild(category.categoryKey, childCategory.id)"
              >
                <text class="category-text">{{ childCategory.title }}</text>
                <text class="chevron-icon" :class="{ rotated: expandedChildren[`${category.categoryKey}-${childCategory.id}`] }">‹</text>
              </view>
              
              <!-- 文章列表 -->
              <view 
                class="nested-article-list"
                :class="{ open: expandedChildren[`${category.categoryKey}-${childCategory.id}`] }"
              >
                <view 
                  v-for="article in childCategory.articles" 
                  :key="article.id"
                  class="article-list-item"
                  :class="{ active: String(currentArticleId) === String(article.id) }"
                  @click="selectArticle(article)"
                >
                  <text class="article-title">{{ article.title }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>

    <!-- 拖拽调整宽度的手柄 -->
    <view class="resize-handle" @mousedown="onResizeStart" @touchstart="onResizeStart"></view>
  </view>
</template>

<script>
import { useArticlesStore } from '@/stores/articles.js'
import { useReviewStore } from '@/stores/review.js'
import { storeToRefs } from 'pinia'

export default {
  name: 'Sidebar',
  props: {
    open: {
      type: Boolean,
      default: true
    }
  },
  emits: ['close', 'width-change'],
  data() {
    return {
      currentPage: 'home',
      currentArticleId: '',
      expandedCategories: {},
      expandedChildren: {},
      // 拖拽调整宽度相关状态
      sidebarWidthPx: 300,
      minWidthPx: 240,
      maxWidthPx: 560,
      resizing: false,
      startX: 0,
      startWidthPx: 300,
    }
  },

  setup() {
    const articlesStore = useArticlesStore()
    const { sidebarStructure } = storeToRefs(articlesStore)
    
    const reviewStore = useReviewStore()
    const { pendingToday } = storeToRefs(reviewStore)
    
    return {
      articlesStore,
      sidebarStructure,
      reviewStore,
      pendingToday
    }
  },
  
  // uni-app 生命周期：页面每次展示都会触发
  async onShow() {
    // 高亮当前已打开文章
    try {
      const lastId = uni.getStorageSync('sidebar.lastArticleId')
      if (lastId) this.currentArticleId = String(lastId)
    } catch (e) {}
    
    // 刷新复习统计，确保徽标数字是最新的
    try {
      await this.reviewStore.fetchStats()
    } catch (e) {
      console.warn('刷新复习统计失败:', e)
    }
  },

  async mounted() {
    // 恢复上次保存的侧边栏宽度
    try {
      const savedWidth = uni.getStorageSync('sidebar.widthPx')
      if (savedWidth) {
        this.sidebarWidthPx = Number(savedWidth)
      }
    } catch (e) {
      console.warn('恢复侧边栏宽度失败:', e)
    }

    this.loadExpansionState()
    this.initializeExpandedState()

    // 拉取今日复习统计，填充 pendingToday
    try {
      await this.reviewStore.fetchStats()
    } catch (e) {
      console.warn('加载复习统计失败:', e)
    }

    // 确保分类与文章初始化（只初始化一次）
    if (!this.articlesStore.hierarchicalCategories.length) {
      try {
        await this.articlesStore.fetchCategories()
      } catch (e) {
        console.warn('加载分类失败:', e)
      }
    }
    if (!this.articlesStore.allArticles.length) {
      try {
        await this.articlesStore.fetchAllArticles()
      } catch (e) {
        console.warn('加载文章列表失败:', e)
      }
    }

    // 初始化高亮
    try {
      const lastId = uni.getStorageSync('sidebar.lastArticleId')
      if (lastId) this.currentArticleId = String(lastId)
    } catch (e) {}
  },

  computed: {
    // 使用 Pinia 的层级数据渲染四个分类及其子文章
    // sidebarStructure 已通过 storeToRefs 在 setup 中返回，这里作为计算属性的兜底
    dynamicSidebarStructure() {
      return this.sidebarStructure || []
    },
    
    // 动态计算侧边栏样式（宽度和位置）
    computedSidebarStyle() {
      const left = this.open ? '0px' : `-${this.sidebarWidthPx}px`
      return {
        width: this.sidebarWidthPx + 'px',
        left
      }
    }
  },
  
  methods: {
    // 本地存储方法
    loadExpansionState() {
      try {
        const expandedCategories = uni.getStorageSync('sidebar.expandedCategories')
        const expandedChildren = uni.getStorageSync('sidebar.expandedChildren')
        
        if (expandedCategories) {
          this.expandedCategories = typeof expandedCategories === 'string' ? 
            JSON.parse(expandedCategories) : expandedCategories
        }
        
        if (expandedChildren) {
          this.expandedChildren = typeof expandedChildren === 'string' ? 
            JSON.parse(expandedChildren) : expandedChildren
        }
      } catch (error) {
        console.warn('加载侧边栏展开状态失败:', error)
      }
    },

    saveExpansionState() {
      try {
        uni.setStorageSync('sidebar.expandedCategories', this.expandedCategories)
        uni.setStorageSync('sidebar.expandedChildren', this.expandedChildren)
      } catch (error) {
        console.warn('保存侧边栏展开状态失败:', error)
      }
    },

    initializeExpandedState() {
      // 如果没有保存的展开状态，默认展开英语一
      if (!Object.keys(this.expandedCategories).length) {
        this.expandedCategories['pg_eng1'] = true
        this.saveExpansionState()
      }
    },

    // 切换展开/收起方法
    toggleCategory(categoryKey) {
      this.expandedCategories[categoryKey] = !this.expandedCategories[categoryKey]
      this.saveExpansionState()
      this.$forceUpdate() // 强制更新视图
    },
    
    toggleChild(categoryKey, childId) {
      const key = `${categoryKey}-${childId}`
      this.expandedChildren[key] = !this.expandedChildren[key]
      this.saveExpansionState()
      this.$forceUpdate() // 强制更新视图
    },
    
    selectArticle(article) {
      console.log('选择文章:', article.title)
      
      // 保存最后打开的文章ID
      try {
        uni.setStorageSync('sidebar.lastArticleId', String(article.id))
      } catch (error) {
        console.warn('保存最后文章ID失败:', error)
      }
      
      // 导航到文章页面
      uni.navigateTo({
        url: `/pages/article/detail?id=${article.id}`
      })
      
      // 在移动端设备上自动关闭侧边栏
      const systemInfo = uni.getSystemInfoSync()
      if (systemInfo.windowWidth <= 768) {
        this.$emit('close')
      }
    },
    
    navigateToHome() {
      this.currentPage = 'home'
      uni.switchTab ? uni.switchTab({ url: '/pages/home/home' }) : uni.navigateTo({ url: '/pages/home/home' })
      this.handleNavClick()
    },
    
    async navigateToReview() {
      this.currentPage = 'review'
      // 跳转前刷新统计数据，确保复习页面有最新数据
      try {
        await this.reviewStore.fetchStats()
      } catch (e) {
        console.warn('复习前刷新统计失败:', e)
      }
      uni.navigateTo({ url: '/pages/review/review' })
      this.handleNavClick()
    },
    
    navigateToStats() {
      this.currentPage = 'stats'
      uni.navigateTo({ url: '/pages/stats/overview' })
      this.handleNavClick()
    },
    
    handleNavClick() {
      // 在移动端设备上自动关闭侧边栏
      const systemInfo = uni.getSystemInfoSync()
      if (systemInfo.windowWidth <= 768) {
        this.$emit('close')
      }
    },

    // 拖拽调整宽度相关方法
    onResizeStart(e) {
      this.resizing = true
      const point = (e.touches && e.touches[0]) ? e.touches[0] : e
      this.startX = point?.clientX || 0
      this.startWidthPx = this.sidebarWidthPx
      
      // 添加全局事件监听器
      window.addEventListener('mousemove', this.onResizing)
      window.addEventListener('mouseup', this.onResizeEnd)
      window.addEventListener('touchmove', this.onResizing, { passive: false })
      window.addEventListener('touchend', this.onResizeEnd)
      
      // 阻止默认行为
      e.preventDefault && e.preventDefault()
    },

    onResizing(e) {
      if (!this.resizing) return
      
      const point = (e.touches && e.touches[0]) ? e.touches[0] : e
      const clientX = point?.clientX
      if (typeof clientX !== 'number') return
      
      const delta = clientX - this.startX
      let nextWidth = this.startWidthPx + delta
      
      // 限制宽度范围
      nextWidth = Math.max(this.minWidthPx, Math.min(this.maxWidthPx, nextWidth))
      
      this.sidebarWidthPx = nextWidth
      
      // 通知父组件宽度变化
      this.$emit('width-change', this.sidebarWidthPx)
      
      // 阻止默认行为
      e.preventDefault && e.preventDefault()
    },

    onResizeEnd() {
      if (!this.resizing) return
      
      this.resizing = false
      
      // 移除全局事件监听器
      window.removeEventListener('mousemove', this.onResizing)
      window.removeEventListener('mouseup', this.onResizeEnd)
      window.removeEventListener('touchmove', this.onResizing)
      window.removeEventListener('touchend', this.onResizeEnd)
      
      // 保存宽度到本地存储
      try {
        uni.setStorageSync('sidebar.widthPx', this.sidebarWidthPx)
      } catch (e) {
        console.warn('保存侧边栏宽度失败:', e)
      }
    }
  }
}
</script>

<style scoped>
.sidebar {
  position: fixed;
  top: 0;
  bottom: 0;
  background: white;
  box-shadow: 2rpx 0 8rpx rgba(0, 0, 0, 0.1);
  z-index: 1000;
  transition: left 0.3s ease;
  display: flex;
  flex-direction: column;
}

.sidebar-show {
  left: 0;
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 30rpx 40rpx;
  border-bottom: 1rpx solid #ecf0f1;
  background: #f8f9fa;
}

.sidebar-title {
  font-size: 36rpx;
  font-weight: 600;
  color: #2c3e50;
}

.close-sidebar-btn {
  width: 60rpx;
  height: 60rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #ecf0f1;
}

.close-icon {
  font-size: 32rpx;
  color: #7f8c8d;
}

/* 功能导航样式 */
.sidebar-navigation {
  padding: 30rpx 0;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 24rpx 40rpx;
  transition: all 0.2s ease;
  position: relative;
}

.nav-item:hover {
  background: #f8f9fa;
}

.nav-item.active {
  background: #e3f2fd;
}

.nav-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6rpx;
  background: #3498db;
}

.nav-icon {
  font-size: 32rpx;
  width: 40rpx;
  text-align: center;
}

.nav-text {
  flex: 1;
  font-size: 28rpx;
  color: #7f8c8d;
}

.nav-item.active .nav-text {
  color: #3498db;
  font-weight: 600;
}

.nav-badge {
  background: #e4573f;
  border-radius: 50%;
  width: 40rpx;
  height: 40rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2rpx 6rpx rgba(228, 87, 63, 0.3);
  border: 2rpx solid #fff;
  position: relative;
}

.badge-text {
  color: white;
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.sidebar-divider {
  height: 2rpx;
  background: #ecf0f1;
  margin: 0 30rpx 30rpx 30rpx;
}

/* 文章列表样式 */
.article-scroll {
  flex: 1;
  overflow: hidden;
}

.article-list {
  padding-bottom: 40rpx;
}

.category-section {
  margin-bottom: 20rpx;
}

.article-category-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 40rpx;
  background: #f8f9fa;
  cursor: pointer;
  transition: all 0.2s ease;
}

.article-category-title:hover {
  background: #e9ecef;
}

.article-category-title.expanded {
  background: #e3f2fd;
}

.category-text {
  font-size: 28rpx;
  font-weight: 600;
  color: #2c3e50;
}

.article-category-title.expanded .category-text {
  color: #3498db;
}

.chevron-icon {
  font-size: 24rpx;
  color: #7f8c8d;
  transition: transform 0.2s ease;
  transform: rotate(-90deg);
}

.chevron-icon.rotated {
  transform: rotate(0deg);
}

/* 嵌套列表样式 */
.nested-article-list {
  max-height: 0;
  overflow: hidden;
  transition: max-height 0.3s ease;
}

.nested-article-list.open {
  max-height: none;
  overflow: visible;
}

.child-category {
  margin-bottom: 10rpx;
}

.article-category-title.level-2 {
  background: #ffffff;
  padding-left: 70rpx;
}

.article-category-title.level-2 .category-text {
  font-size: 26rpx;
  font-weight: 500;
  color: #5a6c7d;
}

.article-category-title.level-2:hover {
  background: #f1f3f4;
}

.article-category-title.level-2.expanded {
  background: #e8f4fd;
}

.article-category-title.level-2.expanded .category-text {
  color: #3498db;
}

/* 文章列表项样式 */
.article-list-item {
  padding: 16rpx 100rpx;
  transition: all 0.2s ease;
  position: relative;
}

.article-list-item:hover {
  background: #f8f9fa;
}

.article-list-item.active {
  background: #e3f2fd;
}

.article-list-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6rpx;
  background: #3498db;
}

.article-title {
  font-size: 24rpx;
  color: #7f8c8d;
}

.article-list-item.active .article-title {
  color: #3498db;
  font-weight: 600;
}

/* 折叠状态下的样式 */
.sidebar.collapsed {
  width: 120rpx;
}

.sidebar.collapsed .nav-text,
.sidebar.collapsed .category-text,
.sidebar.collapsed .article-title {
  display: none;
}

.sidebar.collapsed .nav-item {
  justify-content: center;
  padding: 24rpx 30rpx;
}

.sidebar.collapsed .nav-badge {
  position: absolute;
  top: 6rpx;
  right: 6rpx;
  width: 34rpx;
  height: 34rpx;
}

.sidebar.collapsed .badge-text {
  font-size: 20rpx;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .sidebar {
    width: 500rpx;
    left: -500rpx;
  }
  
  .nav-item {
    padding: 30rpx 40rpx;
  }
  
  .nav-icon {
    font-size: 36rpx;
  }
  
  .nav-text {
    font-size: 32rpx;
  }
  
  .nav-badge {
    width: 38rpx;
    height: 38rpx;
  }
  
  .badge-text {
    font-size: 21rpx;
  }
}

/* 拖拽调整宽度的手柄样式 */
.resize-handle {
  position: absolute;
  top: 0;
  right: 0;
  width: 12px;
  height: 100%;
  cursor: col-resize;
  touch-action: none;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
}

.resize-handle::after {
  content: '';
  width: 3px;
  height: 30px;
  background: #d0d7de;
  border-radius: 2px;
  transition: background-color 0.2s ease;
}

.resize-handle:hover::after {
  background: #3498db;
}

/* 拖拽时的样式 */
.sidebar.resizing {
  user-select: none;
  pointer-events: none;
}

.sidebar.resizing .resize-handle {
  pointer-events: all;
}
</style>
