<template>
  <view class="test-page">
    <view class="header">
      <text class="title">华为登录功能测试</text>
      <text class="subtitle">测试华为OAuth登录和用户信息获取</text>
    </view>

    <view class="status-section">
      <text class="section-title">当前状态</text>
      <view class="status-item">
        <text class="label">设备支持华为OAuth:</text>
        <text class="value" :class="hasHuaweiOauth ? 'success' : 'error'">
          {{ hasHuaweiOauth ? '✅ 支持' : '❌ 不支持' }}
        </text>
      </view>
      <view class="status-item">
        <text class="label">用户登录状态:</text>
        <text class="value" :class="user.isLoggedIn ? 'success' : 'warning'">
          {{ user.isLoggedIn ? '✅ 已登录' : '⚠️ 未登录' }}
        </text>
      </view>
      <view v-if="user.isLoggedIn" class="status-item">
        <text class="label">用户名:</text>
        <text class="value">{{ user.username }}</text>
      </view>
    </view>

    <view class="buttons-section">
      <text class="section-title">测试功能</text>
      
      <button class="test-button primary" @click="getProviderSync">
        <text class="button-text">1. 检测OAuth提供方</text>
      </button>
      
      <button class="test-button" @click="loginHuawei" :disabled="!hasHuaweiOauth">
        <text class="button-text">2. 华为登录</text>
      </button>
      
      <button class="test-button" @click="getUserInfoHuawei" :disabled="!hasHuaweiOauth">
        <text class="button-text">3. 获取用户信息</text>
      </button>
      
      <button class="test-button danger" @click="logout" v-if="user.isLoggedIn">
        <text class="button-text">退出登录</text>
      </button>
    </view>

    <view class="logs-section">
      <text class="section-title">调试日志</text>
      <view class="logs-container">
        <view v-for="(log, index) in logs" :key="index" class="log-item" :class="log.type">
          <text class="log-time">{{ log.time }}</text>
          <text class="log-content">{{ log.content }}</text>
        </view>
        <view v-if="logs.length === 0" class="no-logs">
          <text>暂无日志</text>
        </view>
      </view>
      <button class="test-button secondary" @click="clearLogs">
        <text class="button-text">清空日志</text>
      </button>
    </view>

    <view class="info-section">
      <text class="section-title">说明</text>
      <text class="info-text">
        1. 首先点击"检测OAuth提供方"查看设备是否支持华为登录
        2. 如果支持，点击"华为登录"进行登录测试
        3. 登录成功后，点击"获取用户信息"获取用户详细信息
        4. 查看调试日志了解详细的API返回信息
      </text>
    </view>
  </view>
</template>

<script>
import { useUserStore } from '@/stores/user.js'
import { userApi } from '@/common/api.js'

export default {
  name: 'HuaweiLoginTest',
  
  data() {
    return {
      hasHuaweiOauth: false,
      logs: [],
      huaweiAuthResult: null
    }
  },
  
  computed: {
    user() {
      return useUserStore()
    }
  },
  
  onLoad() {
    this.addLog('页面加载完成', 'info')
    this.getProviderSync()
  },
  
  methods: {
    addLog(content, type = 'info') {
      const now = new Date()
      const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`
      
      this.logs.unshift({
        time,
        content,
        type
      })
      
      // 限制日志数量
      if (this.logs.length > 50) {
        this.logs = this.logs.slice(0, 50)
      }
      
      console.log(`[${time}] ${content}`)
    },
    
    clearLogs() {
      this.logs = []
      this.addLog('日志已清空', 'info')
    },
    
    getProviderSync() {
      this.addLog('开始检测OAuth提供方...', 'info')
      
      try {
        const provider = uni.getProviderSync({ service: 'oauth' })
        this.addLog(`原始返回: ${JSON.stringify(provider)}`, 'success')
        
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
        
        this.addLog(`解析后的提供方列表: ${JSON.stringify(list)}`, 'info')
        
        this.hasHuaweiOauth = Array.isArray(list) && list.includes('huawei')
        
        if (this.hasHuaweiOauth) {
          this.addLog('✅ 设备支持华为OAuth登录', 'success')
        } else {
          this.addLog('❌ 设备不支持华为OAuth登录', 'error')
          this.addLog('可能原因: 1) 不在鸿蒙平台 2) 未配置华为登录 3) 设备不支持', 'warning')
        }
        
        uni.showToast({ 
          title: this.hasHuaweiOauth ? '支持华为登录' : '不支持华为登录', 
          icon: 'none' 
        })
        
      } catch (e) {
        this.addLog(`检测失败: ${e.message}`, 'error')
        this.hasHuaweiOauth = false
        uni.showToast({ title: '检测失败', icon: 'error' })
      }
    },
    
    loginHuawei() {
      if (!this.hasHuaweiOauth) {
        this.addLog('设备不支持华为OAuth，无法登录', 'error')
        return
      }
      
      this.addLog('开始华为登录...', 'info')
      
      uni.login({
        provider: 'huawei',
        success: (res) => {
          this.addLog(`登录成功: ${JSON.stringify(res)}`, 'success')
          this.huaweiAuthResult = res.authResult || null
          
          // 自动获取用户信息
          setTimeout(() => {
            this.getUserInfoHuawei()
          }, 300)
        },
        fail: (err) => {
          this.addLog(`登录失败: ${JSON.stringify(err)}`, 'error')
          uni.showToast({ title: '华为登录失败', icon: 'error' })
        }
      })
    },
    
    getUserInfoHuawei() {
      if (!this.hasHuaweiOauth) {
        this.addLog('设备不支持华为OAuth，无法获取用户信息', 'error')
        return
      }
      
      this.addLog('开始获取用户信息...', 'info')
      
      uni.getUserInfo({
        provider: 'huawei',
        success: async (res) => {
          this.addLog(`获取用户信息成功: ${JSON.stringify(res)}`, 'success')
          
          const info = res.userInfo || {}
          const auth = res.authResult || {}
          const loginAuth = this.huaweiAuthResult || {}
          
          const openId = auth.openId || auth.openid || loginAuth.openId || loginAuth.openid
          const unionId = auth.unionId || auth.unionid || loginAuth.unionId || loginAuth.unionid
          
          this.addLog(`解析用户信息: ${JSON.stringify(info)}`, 'info')
          this.addLog(`openId: ${openId}, unionId: ${unionId}`, 'info')
          
          try {
            const resp = await userApi.oauthHuawei({
              openId,
              unionId,
              displayName: info.displayName || info.nickName || info.name,
              email: info.email || '',
              avatarUri: info.avatarUri || info.avatarUrl || info.headimgurl || ''
            })

            if (resp.data?.success) {
              const userStore = useUserStore()
              userStore.setProfile(resp.data.user)
              if (resp.data.token) {
                uni.setStorageSync('auth_token', resp.data.token)
              }
              this.addLog('✅ 已持久化到后端并建立会话', 'success')
              uni.showToast({ title: '华为登录成功', icon: 'success' })
            } else {
              this.addLog(`后端返回错误: ${JSON.stringify(resp.data)}`, 'error')
              uni.showToast({ title: resp.data?.message || '登录失败', icon: 'none' })
            }
          } catch (e) {
            this.addLog(`oauthHuawei 调用失败: ${e?.message || e}`, 'error')
            uni.showToast({ title: '登录失败，请稍后重试', icon: 'none' })
          }
        },
        fail: (err) => {
          this.addLog(`获取用户信息失败: ${JSON.stringify(err)}`, 'error')
          uni.showToast({ title: '获取用户信息失败', icon: 'error' })
        }
      })
    },
    
    logout() {
      const userStore = useUserStore()
      userStore.logout()
      this.addLog('用户已退出登录', 'info')
      uni.showToast({ title: '已退出登录', icon: 'success' })
    }
  }
}
</script>

<style scoped>
.test-page {
  padding: 40rpx;
  background: #f8f9fa;
  min-height: 100vh;
}

.header {
  text-align: center;
  margin-bottom: 60rpx;
}

.title {
  display: block;
  font-size: 48rpx;
  font-weight: bold;
  color: #1f2937;
  margin-bottom: 20rpx;
}

.subtitle {
  display: block;
  font-size: 28rpx;
  color: #6b7280;
}

.section-title {
  display: block;
  font-size: 36rpx;
  font-weight: 600;
  color: #374151;
  margin-bottom: 30rpx;
  border-bottom: 2rpx solid #e5e7eb;
  padding-bottom: 20rpx;
}

.status-section {
  background: white;
  border-radius: 16rpx;
  padding: 40rpx;
  margin-bottom: 40rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.05);
}

.status-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #f3f4f6;
}

.status-item:last-child {
  border-bottom: none;
  margin-bottom: 0;
}

.label {
  font-size: 28rpx;
  color: #6b7280;
}

.value {
  font-size: 28rpx;
  font-weight: 500;
}

.value.success {
  color: #10b981;
}

.value.error {
  color: #ef4444;
}

.value.warning {
  color: #f59e0b;
}

.buttons-section {
  background: white;
  border-radius: 16rpx;
  padding: 40rpx;
  margin-bottom: 40rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.05);
}

.test-button {
  width: 100%;
  padding: 24rpx;
  margin-bottom: 20rpx;
  border-radius: 12rpx;
  border: none;
  font-size: 30rpx;
  font-weight: 500;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.test-button:last-child {
  margin-bottom: 0;
}

.test-button.primary {
  background: #3b82f6;
  color: white;
}

.test-button.primary:hover {
  background: #2563eb;
}

.test-button.secondary {
  background: #6b7280;
  color: white;
}

.test-button.secondary:hover {
  background: #4b5563;
}

.test-button.danger {
  background: #ef4444;
  color: white;
}

.test-button.danger:hover {
  background: #dc2626;
}

.test-button:not(.primary):not(.secondary):not(.danger) {
  background: #f3f4f6;
  color: #374151;
  border: 2rpx solid #e5e7eb;
}

.test-button:not(.primary):not(.secondary):not(.danger):hover {
  background: #e5e7eb;
}

.test-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.button-text {
  font-size: 30rpx;
  font-weight: 500;
}

.logs-section {
  background: white;
  border-radius: 16rpx;
  padding: 40rpx;
  margin-bottom: 40rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.05);
}

.logs-container {
  background: #1f2937;
  border-radius: 12rpx;
  padding: 20rpx;
  max-height: 600rpx;
  overflow-y: auto;
  margin-bottom: 20rpx;
}

.log-item {
  display: flex;
  margin-bottom: 16rpx;
  font-family: 'Courier New', monospace;
}

.log-item:last-child {
  margin-bottom: 0;
}

.log-time {
  color: #9ca3af;
  font-size: 24rpx;
  margin-right: 20rpx;
  flex-shrink: 0;
}

.log-content {
  color: #e5e7eb;
  font-size: 24rpx;
  word-break: break-all;
  flex: 1;
}

.log-item.success .log-content {
  color: #10b981;
}

.log-item.error .log-content {
  color: #ef4444;
}

.log-item.warning .log-content {
  color: #f59e0b;
}

.no-logs {
  text-align: center;
  color: #9ca3af;
  font-size: 28rpx;
  padding: 40rpx;
}

.info-section {
  background: white;
  border-radius: 16rpx;
  padding: 40rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.05);
}

.info-text {
  display: block;
  font-size: 28rpx;
  color: #6b7280;
  line-height: 1.6;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .test-page {
    padding: 20rpx;
  }
  
  .title {
    font-size: 42rpx;
  }
  
  .subtitle {
    font-size: 26rpx;
  }
  
  .section-title {
    font-size: 32rpx;
  }
  
  .status-section,
  .buttons-section,
  .logs-section,
  .info-section {
    padding: 30rpx;
  }
  
  .test-button {
    padding: 20rpx;
    font-size: 28rpx;
  }
  
  .button-text {
    font-size: 28rpx;
  }
}
</style>
