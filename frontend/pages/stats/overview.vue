<template>
  <view class="stats-page">
    <view v-if="loading" class="loading">加载中...</view>
    <view v-else>
      <view class="cards">
        <view class="card">
          <text class="label">总文章数</text>
          <text class="value">{{ overview.articles?.total || 0 }}</text>
        </view>
        <view class="card">
          <text class="label">已测文章</text>
          <text class="value">{{ overview.quiz?.completedArticles || 0 }}</text>
        </view>
        <view class="card">
          <text class="label">平均得分率</text>
          <text class="value">{{ overview.quiz?.averageScore || 0 }}%</text>
        </view>
        <view class="card">
          <text class="label">今日待复习</text>
          <text class="value">{{ overview.fsrs?.todayPendingCards || 0 }}</text>
        </view>
      </view>

      <view class="charts">
        <view class="chart-container">
          <text class="chart-title">最近7天测验次数</text>
          <qiun-data-charts type="column" :chartData="quizChartData" :opts="columnOpts" />
        </view>
        <view class="chart-container">
          <text class="chart-title">最近7天复习次数</text>
          <qiun-data-charts type="column" :chartData="fsrsChartData" :opts="columnOpts" />
        </view>
        <view class="chart-container">
          <text class="chart-title">FSRS状态分布</text>
          <qiun-data-charts type="pie" :chartData="stateChartData" :opts="pieOpts" />
        </view>
      </view>

      <view v-if="!isLoggedIn" class="empty">
        <text>未登录，登录后可查看你的个人统计。</text>
      </view>
    </view>
  </view>
</template>

<script>
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ref, computed, watch } from 'vue'
import api from '@/common/api.js'
import { useUserStore } from '@/stores/user.js'
import { useArticlesStore } from '@/stores/articles.js'
import { useReviewStore } from '@/stores/review.js'

export default {
  setup() {
    const loading = ref(true)
    const overview = ref({})
    const isLoggedIn = ref(false)
    const userStore = useUserStore()
    const articlesStore = useArticlesStore()
    const reviewStore = useReviewStore()

    // 图表数据
    const quizChartData = ref({ categories: [], series: [] })
    const fsrsChartData = ref({ categories: [], series: [] })
    const stateChartData = ref({ series: [] })

    // 图表配置
    const columnOpts = {
      color: ['#3b82f6', '#10b981'],
      padding: [15, 10, 10, 10],
      legend: { show: false },
      xAxis: { 
        disableGrid: true,
        labelCount: 7,
        fontSize: 10
      },
      yAxis: { 
        gridType: 'dash', 
        dashLength: 2,
        fontSize: 10
      },
      extra: { 
        column: { 
          type: 'group', 
          width: 20,
          activeBgColor: '#000000',
          activeBgOpacity: 0.08
        } 
      }
    }

    const pieOpts = {
      color: ['#95a5a6', '#f39c12', '#27ae60', '#e74c3c'],
      padding: [5, 5, 5, 5],
      legend: { 
        show: true,
        position: 'right',
        fontSize: 10
      },
      dataLabel: true,
      extra: {
        pie: {
          activeOpacity: 0.5,
          activeRadius: 10,
          offsetAngle: 0,
          labelWidth: 15,
          border: true,
          borderWidth: 3,
          borderColor: '#FFFFFF'
        }
      }
    }

    // 用异步校验替代仅判断本地 token 是否存在
    const checkLogin = async () => {
      try {
        const ok = await userStore.verifyAuth()
        isLoggedIn.value = ok
      } catch (e) {
        isLoggedIn.value = false
      }
    }

    // 构建本地概览数据
    const buildLocalOverview = () => {
      // 文章总数
      const totalArticles = articlesStore.allArticles.length

      // Quiz 本地统计（学习概况同款）
      let completed = 0, totalScore = 0, scored = 0
      const allResultsTimestamps = []
      userStore.testHistory.forEach((results) => {
        if (Array.isArray(results) && results.length) {
          completed += 1
          const latest = results[results.length - 1]
          if (latest && typeof latest.scorePercentage === 'number') {
            totalScore += latest.scorePercentage
            scored += 1
          }
          results.forEach(r => {
            const ts = r?.timestamp || r?.createdAt || r?.created_at
            if (ts) allResultsTimestamps.push(ts)
          })
        }
      })
      const averageScore = scored ? Math.round(totalScore / scored) : 0

      // 最近7天测验次数（本地日期、零填充、固定顺序）
      const pad2 = (n) => String(n).padStart(2, '0')
      const fmtLocal = (d) => `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`
      const byDate = {}
      const orderedKeys = []
      const today = new Date()
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
        const key = fmtLocal(d)
        byDate[key] = 0
        orderedKeys.push(key)
      }
      allResultsTimestamps.forEach(ts => {
        const dt = new Date(ts)
        const key = fmtLocal(dt)
        if (byDate[key] !== undefined) byDate[key] += 1
      })
      const quizRecent = orderedKeys.map(date => ({ date, count: byDate[date] }))

      // FSRS 概览（来自 reviewStore.fetchStats() 的结果）
      const fsrsStats = reviewStore.stats || {}
      const fsrsRecent = (fsrsStats.recentActivity || []).map(x => ({ date: x.date, count: Number(x.count || 0) }))
      const stateStats = fsrsStats.stateStats || {}
      const todayPendingCards = Number(fsrsStats.todayPendingCards || 0)

      return {
        articles: { total: totalArticles },
        quiz: { completedArticles: completed, averageScore, recent: quizRecent },
        fsrs: { todayPendingCards, stateStats, recent: fsrsRecent }
      }
    }

    const buildCharts = () => {
      // Quiz 最近7天数据
      const quizRecent = overview.value?.quiz?.recent || []
      quizChartData.value = {
        categories: quizRecent.map(d => d.date?.substring(5) || d.date), // 只显示月-日
        series: [{
          name: '测验次数',
          data: quizRecent.map(d => Number(d.count || 0))
        }]
      }

      // FSRS 最近7天数据
      const fsrsRecent = overview.value?.fsrs?.recent || []
      fsrsChartData.value = {
        categories: fsrsRecent.map(d => d.date?.substring(5) || d.date), // 只显示月-日
        series: [{
          name: '复习次数',
          data: fsrsRecent.map(d => Number(d.count || 0))
        }]
      }

      // FSRS 状态分布数据
      const states = overview.value?.fsrs?.stateStats || {}
      const stateNames = {
        'New': '新卡片',
        'Learning': '学习中', 
        'Review': '复习中',
        'Relearning': '重新学习'
      }
      const entries = Object.entries(states).filter(([k, v]) => Number(v) > 0)
      stateChartData.value = {
        series: entries.map(([name, val]) => ({
          name: stateNames[name] || name,
          data: Number(val)
        }))
      }
    }

    const fetchOverview = async () => {
      loading.value = true
      try {
        // 初始化用户和文章数据
        await userStore.initialize?.()
        isLoggedIn.value = !!userStore.isLoggedIn

        if (!articlesStore.allArticles.length) {
          await Promise.all([
            articlesStore.fetchCategories?.(),
            articlesStore.fetchAllArticles?.()
          ])
        }

        // 拉取一次 FSRS 统计（只用于 FSRS 卡片和图表）
        if (isLoggedIn.value) {
          try {
            await reviewStore.fetchStats?.()
          } catch (fsrsError) {
            console.warn('获取FSRS统计失败:', fsrsError)
            // FSRS 失败不影响整体统计显示
          }
        }

        // 已登录先同步测验历史（保证是该用户的数据）
        if (isLoggedIn.value) {
          try {
            await userStore.syncTestHistoryFromServer?.()
          } catch (e) {
            console.warn('拉取测验历史失败:', e)
          }
        }

        // 构建本地概览并生成图表
        overview.value = buildLocalOverview()
        buildCharts()
      } catch (e) {
        overview.value = {}
        uni.showToast({ title: '获取统计失败', icon: 'none' })
        console.warn('构建本地统计失败:', e)
      } finally {
        loading.value = false
      }
    }

    onLoad(async () => {
      await fetchOverview()
    })

    onShow(async () => {
      await fetchOverview()
    })

    // 监听用户ID变化，自动刷新统计
    watch(() => userStore.profile?.id, async (newUserId, oldUserId) => {
      if (newUserId !== oldUserId) {
        console.log('用户切换，刷新统计数据')
        await fetchOverview()
      }
    })

    return { 
      loading, 
      overview, 
      isLoggedIn,
      quizChartData,
      fsrsChartData,
      stateChartData,
      columnOpts,
      pieOpts
    }
  }
}
</script>

<style scoped>
.stats-page { padding: 16px; }
.loading { text-align: center; color: #6b7280; padding: 40px 0; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-bottom: 16px; }
.card { background: #fff; border-radius: 8px; padding: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.06); }
.label { color: #6b7280; font-size: 12px; display: block; }
.value { font-size: 20px; font-weight: 700; color: #111827; display: block; margin-top: 6px; }
.charts { display: grid; grid-template-columns: 1fr; gap: 16px; }
.chart-container { background: #fff; border-radius: 8px; padding: 16px; box-shadow: 0 2px 4px rgba(0,0,0,0.06); }
.chart-title { font-size: 14px; font-weight: 600; color: #374151; margin-bottom: 12px; display: block; }
.empty { text-align: center; color: #6b7280; padding: 24px; }
</style>


