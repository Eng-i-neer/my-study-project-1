<template>
  <!-- 只在首页显示用户登录状态 -->
  <view v-if="isHomePage">
    <!-- #ifndef H5 -->
    <view v-if="showDropdown" class="dropdown-backdrop" @click="handleOutsideClick" @touchstart="handleOutsideClick"></view>
    <!-- #endif -->
    <view class="user-status fixed-user-status">
    <view v-if="user.isLoggedIn" class="user-dropdown" :class="{ 'active': showDropdown }" @click="toggleDropdown" @touchstart.stop>
      <view class="user-avatar">
        <text class="avatar-text">{{ avatarText }}</text>
      </view>
      <text class="username">{{ user.username }}</text>
      <text class="dropdown-arrow" :class="{ 'rotated': showDropdown }">▼</text>
      
      <!-- 下拉菜单 -->
      <view v-if="showDropdown" class="dropdown-menu" @click.stop @touchstart.stop>
        <!-- <view class="dropdown-item" @click="viewProfile" @touchstart.stop>
          <text class="dropdown-icon">👤</text>
          <text class="dropdown-text">个人信息</text>
        </view>
        <view class="dropdown-item" @click="viewSettings" @touchstart.stop>
          <text class="dropdown-icon">⚙️</text>
          <text class="dropdown-text">设置</text>
        </view>
        <view class="dropdown-divider"></view> -->
        <view class="dropdown-item logout" @click="onLogout" @touchstart.stop>
          <text class="dropdown-icon">🚪</text>
          <text class="dropdown-text">退出登录</text>
        </view>
        <!-- <view class="dropdown-item" @click="switchHuaweiAccount" @touchstart.stop>
          <text class="dropdown-icon">🔄</text>
          <text class="dropdown-text">退出并切换账号</text>
        </view> -->
      </view>
    </view>
    <view v-else class="login-section">
      <view class="login-btn" @click="openLogin">
        <view class="login-btn-content">
          <view class="login-avatar">
            <text class="login-avatar-text">👤</text>
          </view>
          <text class="login-text">登录</text>
          <text class="login-arrow">▼</text>
        </view>
      </view>
    </view>

    <!-- 登录弹窗 -->
    <view v-if="user.showLoginModal" class="login-modal-backdrop" @click="closeLogin">
      <view class="login-modal" @click.stop @touchstart.stop @touchend.stop>
        <text class="modal-title">账号登录</text>

        <view class="form-item">
          <text class="label">用户名</text>
          <uni-easyinput
            v-model="username"
            type="text"
            placeholder="请输入用户名"
            trim="both"
            maxlength="50"
            confirm-type="next"
            :styles="inputStyles"
            :inputBorder="false"
          />
        </view>

        <view class="form-item">
          <text class="label">密码</text>
          <uni-easyinput
            v-model="password"
            type="password"
            placeholder="请输入密码"
            trim="both"
            maxlength="50"
            confirm-type="done"
            :styles="inputStyles"
            :inputBorder="false"
            @confirm="submitLogin"
          />
        </view>

        <view v-if="user.error" class="error-text">{{ user.error }}</view>

        <!-- 其他登录方式 - 华为账号登录 -->
        <view class="oauth-divider">
          <text class="divider-line"></text>
          <text class="divider-text">其他登录方式</text>
          <text class="divider-line"></text>
        </view>

        <view v-if="hasHuaweiOauth" class="huawei-login-section">
          <button class="huawei-btn" @click.stop="loginHuawei(true)">
            <text class="huawei-btn-text">华为账号登录</text>
          </button>

          <!-- <view class="switch-account-row">
            <text class="switch-link" @click.stop="switchHuaweiAccount">切换华为账号</text>
          </view> -->

          <view class="agreements-row">
            <view class="checkbox" :class="{ checked: agreeHuawei }" @click.stop="agreeHuawei = !agreeHuawei"></view>
            <text class="agreements-text">
              阅读并同意我们的
              <text class="link" @click.stop.prevent="openAgreement('user')">用户协议</text>、
              <text class="link" @click.stop.prevent="openAgreement('privacy')">隐私政策</text>
              以及
              <text class="link" @click.stop.prevent="openAgreement('huawei')">华为账号用户认证协议</text>
            </text>
          </view>
        </view>

        <view v-else class="huawei-unsupported">
          当前设备不支持华为账号登录
        </view>

        <view class="actions">
          <button class="btn cancel" @click="closeLogin">
            <text class="btn-text">取消</text>
          </button>
          <button class="btn primary" :disabled="user.loading" @click="submitLogin">
            <text class="btn-text" v-if="!user.loading">登录</text>
            <text class="btn-text" v-else>登录中...</text>
          </button>
        </view>
      </view>
    </view>

    <!-- 协议弹窗（全屏） -->
    <view v-if="showAgreementModal" class="agreement-backdrop" @click="closeAgreement">
      <view class="agreement-panel" @click.stop>
        <view class="agreement-header">
          <view class="agreement-back-btn"
                @tap.stop="closeAgreement"
                @click.stop="closeAgreement"
                @touchstart.stop="closeAgreement">
            <text class="agreement-back-icon">‹</text>
          </view>
          <text class="agreement-title">{{ agreementTitle }}</text>
        </view>
        <web-view
          :src="agreementSrc"
          class="agreement-webview"
          :webview-styles="webviewStyles"
        />
      </view>
    </view>
    </view>
  </view>
</template>

<script>
import { computed, reactive, ref, onMounted, onUnmounted } from 'vue'
import { useUserStore } from '@/stores/user.js'
import { userApi } from '@/common/api.js'

export default {
  name: 'UserStatus',
  setup() {
    const user = useUserStore()
    const username = ref('')
    const password = ref('')
    const showDropdown = ref(false)
    
    // 检测当前页面是否为首页
    const isHomePage = computed(() => {
      const pages = getCurrentPages()
      if (pages.length === 0) return false
      
      const currentPage = pages[pages.length - 1]
      const route = currentPage.route || currentPage.$page?.fullPath
      
      // 检查是否为首页路径
      return route === 'pages/home/home' || route === '/pages/home/home'
    })

    // uni-easyinput 样式配置
    const inputStyles = {
      color: '#374151',
      fontSize: '26rpx',
      backgroundColor: '#f9fafb',
      borderRadius: '10rpx',
      borderColor: '#e5e7eb',
      borderWidth: '1rpx',
      padding: '18rpx 22rpx'
    }

    const avatarText = computed(() => {
      const name = user.username || ''
      return name ? name.charAt(0).toUpperCase() : 'U'
    })

    const toggleDropdown = (event) => {
      event?.stopPropagation?.()
      showDropdown.value = !showDropdown.value
    }

    const openLogin = () => user.showLoginModalAction()
    const closeLogin = () => user.hideLoginModal()

    const submitLogin = async () => {
      if (!username.value || !password.value) {
        uni.showToast({ title: '请输入用户名和密码', icon: 'none' })
        return
      }
      if (!agreeHuawei.value) {
        uni.showToast({ title: '请先勾选协议', icon: 'none' })
        return
      }
      const ok = await user.login(username.value.trim(), password.value.trim())
      if (ok) {
        uni.showToast({ title: '登录成功', icon: 'success' })
        user.hideLoginModal()
        // 清空表单
        username.value = ''
        password.value = ''
        // 派发登录成功事件，让其他页面可以监听并重试加载
        uni.$emit('loginSuccess')
      }
    }

    const onLogout = async () => {
      showDropdown.value = false
      await signOutHuaweiProvider() // 确保清掉华为授权会话
      await user.logout()
      uni.showToast({ title: '已退出', icon: 'none' })
    }

    const viewProfile = () => {
      showDropdown.value = false
      uni.showToast({ title: '个人信息功能开发中', icon: 'none' })
    }

    const viewSettings = () => {
      showDropdown.value = false
      uni.showToast({ title: '设置功能开发中', icon: 'none' })
    }

    // 点击其他地方关闭下拉菜单
    // #ifdef H5
    onMounted(() => {
      const handleGlobalClick = (event) => {
        // 检查是否点击的是下拉菜单内部
        const target = event.target
        const dropdown = target?.closest?.('.user-dropdown')
        
        if (showDropdown.value && !dropdown) {
          showDropdown.value = false
        }
      }
      document.addEventListener('click', handleGlobalClick)
      onUnmounted(() => {
        document.removeEventListener('click', handleGlobalClick)
      })
    })
    // #endif
    
    // 非 H5 平台下的处理
    const handleOutsideClick = () => {
      if (showDropdown.value) {
        showDropdown.value = false
      }
    }

    // 华为登录相关
    const hasHuaweiOauth = ref(false)
    const huaweiAuthResult = ref(null)
    const agreeHuawei = ref(false)

    // 协议内嵌弹窗
    const showAgreementModal = ref(false)
    const agreementTitle = ref('')
    const agreementSrc = ref('')
    const wasLoginModalOpen = ref(false)
    
    // Web-view 配置
    const webviewStyles = { bounce: 'none' } // App-Plus: 关闭回弹，避免越过顶部

    const PRIVACY_URL = 'https://agreement-drcn.hispace.dbankcloud.cn/index.html?lang=zh&agreementId=1802885849071808384'
    const USER_URL = 'https://kenglish.livezher.top/api/user-agreement'
    const HUAWEI_AUTH_URL = 'https://privacy.consumer.huawei.com/legal/id/authentication-terms.htm?code=CN&language=zh-CN'

    // 探测是否有 huawei 提供方
    const getProviderSync = () => {
      try {
        const provider = uni.getProviderSync({ service: 'oauth' })
        let list = []
        if (Array.isArray(provider)) list = provider
        else if (provider && typeof provider === 'object') {
          if (Array.isArray(provider.providerIds)) list = provider.providerIds
          else if (Array.isArray(provider.oauth)) list = provider.oauth
          else if (Array.isArray(provider.provider)) list = provider.provider
          else if (Array.isArray(provider.providerObjects)) list = provider.providerObjects.map(o => o && o.id).filter(Boolean)
        }
        hasHuaweiOauth.value = Array.isArray(list) && list.includes('huawei')
      } catch (e) {
        hasHuaweiOauth.value = false
      }
    }

    const openUrl = (url) => {
      try {
        // APP-PLUS
        // @ts-ignore
        if (typeof plus !== 'undefined' && plus.runtime?.openURL) return plus.runtime.openURL(url)
      } catch (e) {}
      if (typeof window !== 'undefined' && window.open) return window.open(url, '_blank')
      uni.setClipboardData({ data: url, success: () => uni.showToast({ title: '已复制链接', icon: 'none' }) })
    }

    const openAgreement = (type) => {
      if (type === 'user') {
        agreementTitle.value = '用户协议'
        agreementSrc.value = USER_URL
      } else if (type === 'privacy') {
        agreementTitle.value = '隐私政策'
        agreementSrc.value = PRIVACY_URL
      } else if (type === 'huawei') {
        agreementTitle.value = '华为账号用户认证协议'
        agreementSrc.value = HUAWEI_AUTH_URL
      } else {
        return
      }
      // 打开协议时隐藏登录弹窗，避免重叠
      wasLoginModalOpen.value = user.showLoginModal
      if (wasLoginModalOpen.value) user.hideLoginModal()
      showAgreementModal.value = true
    }

    const closeAgreement = () => {
      showAgreementModal.value = false
      // 无条件回到登录框
      user.showLoginModalAction()
    }

    const loginHuawei = async (force = false) => {
      if (!hasHuaweiOauth.value) {
        uni.showToast({ title: '当前设备不支持华为登录', icon: 'none' })
        return
      }
      if (!agreeHuawei.value) {
        uni.showToast({ title: '请先勾选协议', icon: 'none' })
        return
      }

      // 强制模式：登录前先深度清理会话，避免静默直登
      if (force) {
        try { await signOutHuaweiProvider() } catch (e) {}
        huaweiAuthResult.value = null
      }

      // #ifdef APP-PLUS
      try {
        plus.oauth.getServices(
          (services) => {
            const svc = (services || []).find(s => s && s.id === 'huawei')
            const opts = {}
            // 多加 select_account 提示，提升弹出账号选择框的概率（按 provider 决定是否识别）
            if (force) opts.prompt = 'select_account login consent'

            const onOk = (res) => { huaweiAuthResult.value = res || null; getUserInfoHuawei() }
            const onFail = (err) => { uni.showToast({ title: '华为登录失败', icon: 'none' }); console.log('authorize/login fail:', err) }

            if (!svc) {
              // 无服务时回退 uni.login（可能没有官方弹框）
              uni.login({
                provider: 'huawei',
                success: (res) => { huaweiAuthResult.value = res.authResult || null; getUserInfoHuawei() },
                fail: onFail
              })
              return
            }

            const invoke = () => {
              if (force) {
                // 强制换号：一定用 login，避免 authorize 带来的静默授权
                svc.login(opts, onOk, onFail)
              } else if (typeof svc.authorize === 'function') {
                svc.authorize(opts, onOk, onFail)
              } else {
                svc.login(opts, onOk, onFail)
              }
            }

            // 再做一次 logout，降低 ROM 复用会话概率
            try {
              svc.logout(invoke, invoke)
            } catch (e) {
              invoke()
            }
          },
          () => {
            // 回退到 uni.login
            uni.login({
              provider: 'huawei',
              success: (res) => { huaweiAuthResult.value = res.authResult || null; getUserInfoHuawei() },
              fail: (err) => { uni.showToast({ title: '华为登录失败', icon: 'none' }); console.log('login fail:', err) }
            })
          }
        )
      } catch (e) {
        uni.login({
          provider: 'huawei',
          success: (res) => { huaweiAuthResult.value = res.authResult || null; getUserInfoHuawei() },
          fail: (err) => { uni.showToast({ title: '华为登录失败', icon: 'none' }); console.log('login fail:', err) }
        })
      }
      // #endif

      // #ifndef APP-PLUS
      uni.login({
        provider: 'huawei',
        success: (res) => { huaweiAuthResult.value = res.authResult || null; getUserInfoHuawei() },
        fail: (err) => { uni.showToast({ title: '华为登录失败', icon: 'none' }); console.log('login fail:', err) }
      })
      // #endif
    }

    const getUserInfoHuawei = async () => {
      uni.getUserInfo({
        provider: 'huawei',
        success: async (res) => {
          const info = res.userInfo || {}
          const auth = res.authResult || {}
          const loginAuth = huaweiAuthResult.value || {}
          const openId = auth.openId || auth.openid || loginAuth.openId || loginAuth.openid
          const unionId = auth.unionId || auth.unionid || loginAuth.unionId || loginAuth.unionid

          try {
            const resp = await userApi.oauthHuawei({
              openId,
              unionId,
              displayName: info.displayName || info.nickName || info.name,
              email: info.email || '',
              avatarUri: info.avatarUri || info.avatarUrl || info.headimgurl || ''
            })
            if (resp.data?.success) {
              user.setProfile(resp.data.user)
              if (resp.data.token) uni.setStorageSync('auth_token', resp.data.token)
              uni.$emit('loginSuccess')
              uni.showToast({ title: '登录成功', icon: 'success' })
              user.hideLoginModal()
            } else {
              uni.showToast({ title: resp.data?.message || '登录失败', icon: 'none' })
            }
          } catch (e) {
            uni.showToast({ title: '登录失败，请稍后重试', icon: 'none' })
          }
        },
        fail: (err) => {
          uni.showToast({ title: '获取用户信息失败', icon: 'none' })
          console.log('getUserInfo fail: ' + JSON.stringify(err))
        }
      })
    }

    // 登出华为授权（App 端优先使用 plus.oauth）
    const signOutHuaweiProvider = async () => {
      const deepClearCookies = () => {
        try {
          // 通用 HBuilder WebView Cookies
          // @ts-ignore
          if (typeof plus !== 'undefined' && plus.navigator?.removeAllCookie) {
            plus.navigator.removeAllCookie()
          }
        } catch (e) {}

        // Android Cookies
        try {
          // @ts-ignore
          if (typeof plus !== 'undefined' && plus.os?.name === 'Android') {
            const CookieManager = plus.android.importClass('android.webkit.CookieManager')
            const cookieManager = CookieManager.getInstance()
            cookieManager.removeAllCookies(null)
            cookieManager.flush()
          }
        } catch (e) {}

        // iOS Cookies
        try {
          // @ts-ignore
          if (typeof plus !== 'undefined' && plus.os?.name === 'iOS') {
            const NSHTTPCookieStorage = plus.ios.importClass('NSHTTPCookieStorage')
            const storage = NSHTTPCookieStorage.sharedHTTPCookieStorage()
            const cookies = storage.cookies()
            const count = cookies?.count?.() ?? 0
            for (let i = 0; i < count; i++) {
              const c = cookies.objectAtIndex(i)
              storage.deleteCookie(c)
            }
            plus.ios.deleteObject(cookies)
            plus.ios.deleteObject(storage)
          }
        } catch (e) {}
      }

      try {
        // #ifdef APP-PLUS
        const ok = await new Promise((resolve) => {
          plus.oauth.getServices(
            (services) => {
              const svc = (services || []).find(s => s && s.id === 'huawei')
              if (!svc) {
                deepClearCookies()
                return resolve(false)
              }
              const done = () => { deepClearCookies(); resolve(true) }
              const fail = () => { deepClearCookies(); resolve(false) }

              try {
                svc.logout(() => {
                  if (typeof svc.revoke === 'function') {
                    svc.revoke(done, done)
                  } else {
                    done()
                  }
                }, () => {
                  if (typeof svc.revoke === 'function') {
                    svc.revoke(done, done)
                  } else {
                    done()
                  }
                })
              } catch (e) {
                done()
              }
            },
            () => { deepClearCookies(); resolve(false) }
          )
        })
        await new Promise(r => setTimeout(r, 600))
        return ok
        // #endif
      } catch (e) {
        console.log('signOutHuaweiProvider error:', e)
      }
      try { deepClearCookies() } catch (e) {}
      await new Promise(r => setTimeout(r, 300))
      return false
    }

    // 切换账号：先登出，再重新发起登录
    const switchHuaweiAccount = async () => {
      await signOutHuaweiProvider()
      try {
        huaweiAuthResult.value = null
        uni.removeStorageSync('auth_token')
        if (user.isLoggedIn) {
          await user.logout()
        }
      } catch (e) {}
      await new Promise(r => setTimeout(r, 800))

      // 不自动拉起登录，避免静默回登；交给用户手动点击"华为账号登录"
      user.showLoginModalAction()
    }

    // 在组件挂载时探测华为登录支持
    onMounted(() => {
      getProviderSync()
    })

    return { 
      user, 
      username,
      password,
      inputStyles,
      avatarText, 
      showDropdown,
      isHomePage,
      toggleDropdown,
      openLogin, 
      closeLogin, 
      submitLogin, 
      onLogout,
      viewProfile,
      viewSettings,
      handleOutsideClick,
      // 华为登录相关
      hasHuaweiOauth, 
      huaweiAuthResult, 
      agreeHuawei,
      PRIVACY_URL, 
      USER_URL, 
      HUAWEI_AUTH_URL,
      getProviderSync, 
      openUrl, 
      // 协议弹窗相关
      showAgreementModal,
      agreementTitle,
      agreementSrc,
      webviewStyles,
      openAgreement,
      closeAgreement,
      loginHuawei, 
      getUserInfoHuawei,
      signOutHuaweiProvider,
      switchHuaweiAccount
    }
  }
}
</script>

<style scoped>
.user-status {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

/* 固定在页面右上角 */
.fixed-user-status {
  position: fixed;
  top: 30rpx;
  right: 30rpx;
  z-index: 1002;
}

/* 用户下拉菜单样式 */
.user-dropdown {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 8rpx 16rpx;
  background: #fff;
  border-radius: 8rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
  border: 1rpx solid #e5e7eb;
  min-width: 140rpx;
}

.user-dropdown:hover {
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.15);
  border-color: #d1d5db;
  transform: translateY(-1rpx);
}

.user-dropdown.active {
  border-color: #3b82f6;
  box-shadow: 0 4rpx 12rpx rgba(59, 130, 246, 0.15);
}

.username {
  font-size: 26rpx;
  color: #374151;
  font-weight: 500;
  flex: 1;
}

.user-avatar {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 2rpx solid #fff;
  box-shadow: 0 2rpx 8rpx rgba(59, 130, 246, 0.2);
}

.avatar-text {
  color: white;
  font-size: 20rpx;
  font-weight: 600;
}

.login-section {
  display: flex;
  align-items: center;
}

.login-btn {
  background: #fff;
  border: 1rpx solid #e5e7eb;
  border-radius: 8rpx;
  transition: all 0.2s ease;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);
  cursor: pointer;
  min-width: 140rpx;
}

.login-btn-content {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 8rpx 16rpx;
}

.login-avatar {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: #f3f4f6;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 2rpx solid #e5e7eb;
  transition: all 0.2s ease;
}

.login-avatar-text {
  font-size: 20rpx;
  color: #9ca3af;
}

.login-btn:hover {
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.15);
  border-color: #3b82f6;
  transform: translateY(-1rpx);
}

.login-btn:hover .login-avatar {
  background: #e0e7ff;
}

.login-btn:hover .login-avatar-text {
  color: #3b82f6;
}

.login-btn:hover .login-arrow {
  color: #3b82f6;
}

.login-text {
  color: #374151;
  font-size: 26rpx;
  font-weight: 500;
  flex: 1;
}

.login-arrow {
  font-size: 20rpx;
  color: #9ca3af;
  transition: transform 0.2s ease;
}

/* 下拉箭头 */
.dropdown-arrow {
  font-size: 20rpx;
  color: #9ca3af;
  transition: transform 0.2s ease;
  transform: rotate(0deg);
}

.dropdown-arrow.rotated {
  transform: rotate(180deg);
}

/* 下拉菜单 */
.dropdown-menu {
  position: absolute;
  top: calc(100% + 4rpx);
  right: 0;
  background: #fff;
  border: 1rpx solid #e5e7eb;
  border-radius: 8rpx;
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.15);
  min-width: 200rpx;
  overflow: hidden;
  animation: dropdownSlideIn 0.2s ease;
  z-index: 1003;
}

@keyframes dropdownSlideIn {
  0% {
    opacity: 0;
    transform: translateY(-10rpx) scale(0.95);
    visibility: visible;
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
    visibility: visible;
  }
}

.dropdown-item {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 24rpx;
  transition: background 0.2s ease;
  cursor: pointer;
  border-bottom: 1rpx solid #f3f4f6;
}

.dropdown-icon {
  font-size: 24rpx;
  width: 32rpx;
  text-align: center;
}

.dropdown-item:hover {
  background: #f9fafb;
}

.dropdown-item:active {
  background: #f3f4f6;
}

.dropdown-item.logout {
  border-bottom: none;
}

.dropdown-item.logout:hover {
  background: #fef2f2;
}

.dropdown-item.logout:active {
  background: #fee2e2;
}

.dropdown-item.logout .dropdown-text {
  color: #dc2626;
}

.dropdown-text {
  font-size: 24rpx;
  color: #374151;
  font-weight: 400;
  flex: 1;
}

.dropdown-divider {
  height: 1rpx;
  background: #e5e7eb;
  margin: 8rpx 0;
}

/* 非 H5 平台的背景遮罩 */
/* #ifndef H5 */
.dropdown-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1001;
  background: transparent;
}
/* #endif */

/* 弹窗样式 */
.login-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.45);
  z-index: 1003;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
}

.login-modal {
  width: 560rpx;
  max-width: 92vw;
  background: #fff;
  border-radius: 16rpx;
  padding: 28rpx;
  box-shadow: 0 20rpx 60rpx rgba(0,0,0,.2);
  animation: modalSlideIn 0.3s ease;
  box-sizing: border-box;
  pointer-events: auto;
}

@keyframes modalSlideIn {
  from {
    opacity: 0;
    transform: translateY(-20rpx) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.modal-title {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
  color: #111827;
  margin-bottom: 24rpx;
}

.form-item {
  margin-bottom: 20rpx;
  width: 100%;
}

.label {
  display: block;
  font-size: 24rpx;
  color: #6b7280;
  margin-bottom: 8rpx;
}

/* uni-easyinput 容器样式 */
.form-item :deep(.uni-easyinput) {
  width: 100%;
  box-sizing: border-box;
}

.form-item :deep(.uni-easyinput__content) {
  background: #f9fafb;
  border: 1rpx solid #e5e7eb;
  border-radius: 10rpx;
  padding: 0;
}

.form-item :deep(.uni-easyinput__content-input) {
  padding: 18rpx 22rpx;
  font-size: 26rpx;
  color: #374151;
  line-height: 1.4;
}

.form-item :deep(.uni-easyinput__placeholder-class) {
  color: #9ca3af;
}

.error-text {
  color: #ef4444;
  font-size: 24rpx;
  margin: 8rpx 0 16rpx;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 20rpx;
  margin-top: 12rpx;
  flex-wrap: wrap;
}

.btn {
  padding: 18rpx 32rpx;
  min-width: 160rpx;
  height: 72rpx;
  border-radius: 12rpx;
  font-size: 28rpx;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.btn.cancel {
  background: #eef2f7;
  color: #374151;
}

.btn.primary {
  background: #4c6ef5;
  color: #fff;
}

.btn-text {
  display: block;
  line-height: 1;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .fixed-user-status {
    top: 20rpx;
    right: 20rpx;
  }
  
  .user-dropdown {
    padding: 6rpx 12rpx;
    gap: 10rpx;
  }
  
  .login-btn-content {
    padding: 6rpx 12rpx;
    gap: 10rpx;
  }
  
  .login-text {
    font-size: 24rpx;
  }
  
  .login-avatar {
    width: 44rpx;
    height: 44rpx;
  }
  
  .user-avatar {
    width: 44rpx;
    height: 44rpx;
  }
  
  .username {
    font-size: 24rpx;
  }
  
  .dropdown-menu {
    min-width: 180rpx;
  }
  
  .dropdown-item {
    padding: 16rpx 20rpx;
    gap: 14rpx;
  }
  
  .dropdown-icon {
    font-size: 22rpx;
    width: 28rpx;
  }
  
  .dropdown-text {
    font-size: 22rpx;
  }
}

@media (max-width: 480px) {
  .fixed-user-status {
    top: 16rpx;
    right: 16rpx;
  }
  
  .user-dropdown {
    padding: 4rpx 8rpx;
    gap: 8rpx;
  }
  
  .login-btn-content {
    padding: 4rpx 8rpx;
    gap: 8rpx;
  }
  
  .login-text {
    font-size: 22rpx;
  }
  
  .login-avatar {
    width: 40rpx;
    height: 40rpx;
  }
  
  .login-avatar-text {
    font-size: 18rpx;
  }
  
  .username {
    font-size: 22rpx;
    max-width: 80rpx;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  
  .user-dropdown {
    min-width: 100rpx;
  }
  
  .login-btn {
    min-width: 100rpx;
  }
  
  .user-avatar {
    width: 40rpx;
    height: 40rpx;
  }
  
  .avatar-text {
    font-size: 18rpx;
  }
  
  .dropdown-menu {
    min-width: 160rpx;
    right: -20rpx;
  }
  
  .dropdown-item {
    padding: 14rpx 16rpx;
    gap: 12rpx;
  }
  
  .dropdown-icon {
    font-size: 20rpx;
    width: 24rpx;
  }
  
  .dropdown-text {
    font-size: 20rpx;
  }
}

/* 华为登录相关样式 */
.oauth-divider {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin: 20rpx 0;
}

.divider-line {
  flex: 1;
  height: 1rpx;
  background: #e5e7eb;
}

.divider-text {
  font-size: 24rpx;
  color: #9ca3af;
}

.huawei-login-section {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-bottom: 8rpx;
}

.huawei-btn {
  height: 88rpx;
  border-radius: 44rpx;
  background: #c0392b;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}


.huawei-btn:hover {
  background: #a93226;
  transform: translateY(-1rpx);
}

.huawei-btn-text {
  color: #fff;
  font-size: 30rpx;
  font-weight: 600;
}

.agreements-row {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
}

.checkbox {
  width: 30rpx;
  height: 30rpx;
  border-radius: 16rpx;
  border: 2rpx solid #9ca3af;
  background: #fff;
  box-sizing: border-box;
  margin-top: 6rpx;
  transition: all 0.2s ease;
  position: relative;
  cursor: pointer;
}

.checkbox.checked {
  border-color: #10b981;
  background: #10b981;
}

.checkbox.checked::after {
  content: '✓';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #fff;
  font-size: 20rpx;
  font-weight: bold;
}

.agreements-text {
  font-size: 22rpx;
  color: #6b7280;
  line-height: 1.6;
}

.link {
  color: #2563eb;
  text-decoration: underline;
  cursor: pointer;
}

.link:hover {
  color: #1d4ed8;
}

.huawei-unsupported {
  font-size: 24rpx;
  color: #9ca3af;
  margin: 12rpx 0 0;
  text-align: center;
  padding: 16rpx;
  background: #f9fafb;
  border-radius: 8rpx;
}

.switch-account-row {
  margin-top: 4rpx;
  display: flex;
  justify-content: flex-end;
}

.switch-link {
  font-size: 24rpx;
  color: #2563eb;
  text-decoration: underline;
  cursor: pointer;
}

.switch-link:hover {
  color: #1d4ed8;
}

/* 协议全屏面板 */
.agreement-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,.45);
  z-index: 1004; /* 高于登录弹窗(1003) */
  display: flex;
}

.agreement-panel {
  position: relative;       /* 新增：作为定位容器 */
  background: #fff;
  width: 100vw;
  height: 100vh;
  border-radius: 0;
  display: flex;
  flex-direction: column;
}

.agreement-header {
  position: relative;
  /* 顶部安全区适配（部分端只识别 constant 或 env） */
  padding-top: constant(safe-area-inset-top);
  padding-top: env(safe-area-inset-top);
  height: calc(88rpx + constant(safe-area-inset-top));
  height: calc(88rpx + env(safe-area-inset-top));
  padding-left: 24rpx; padding-right: 24rpx;
  display: flex; align-items: center; justify-content: center;
  border-bottom: 1rpx solid #e5e7eb;
  z-index: 10;
  background: #fff;
}

.agreement-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #111827;
}

.agreement-back-btn {
  position: absolute;
  left: 12rpx;
  top: 50%;
  transform: translateY(-50%);
  height: 64rpx;
  min-width: 64rpx;
  padding: 0 12rpx;
  background: transparent;
  border: none;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.agreement-back-icon {
  font-size: 40rpx;
  color: #111827;
}

.agreement-webview {
  position: absolute;       /* 关键：改为绝对定位 */
  left: 0; right: 0; bottom: 0;
  top: calc(88rpx + constant(safe-area-inset-top));
  top: calc(88rpx + env(safe-area-inset-top));
  width: 100%;
}
</style>
