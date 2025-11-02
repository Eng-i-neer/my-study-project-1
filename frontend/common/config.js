// 环境配置文件
// 统一管理所有环境变量，提供默认值和类型检查

// 开发环境默认配置
const DEFAULT_CONFIG = {
  // API_BASE_URL: 'https://kenglish.livezher.top/api',
  API_BASE_URL: 'http://192.168.60.103:3000/api',
  WS_BASE_URL: 'ws://172.20.10.13:3000',
  APP_TITLE: '考研英语阅读理解平台',
  APP_ENV: 'development'
}

// 从环境变量获取配置，如果没有则使用默认值
export const config = {
  // API基础URL
  API_BASE_URL: process.env.VUE_APP_API_BASE_URL || DEFAULT_CONFIG.API_BASE_URL,
  
  // WebSocket基础URL
  WS_BASE_URL: process.env.VUE_APP_WS_BASE_URL || DEFAULT_CONFIG.WS_BASE_URL,
  
  // 应用标题
  APP_TITLE: process.env.VUE_APP_TITLE || DEFAULT_CONFIG.APP_TITLE,
  
  // 应用环境
  APP_ENV: process.env.NODE_ENV || DEFAULT_CONFIG.APP_ENV,
  
  // 是否为开发环境
  IS_DEV: process.env.NODE_ENV === 'development',
  
  // 是否为生产环境
  IS_PROD: process.env.NODE_ENV === 'production'
}

// 导出各个配置项以便直接使用
export const {
  API_BASE_URL,
  WS_BASE_URL,
  APP_TITLE,
  APP_ENV,
  IS_DEV,
  IS_PROD
} = config

// 默认导出配置对象
export default config

// 开发环境下打印配置信息
if (IS_DEV) {
  console.log('🔧 环境配置:', config)
}
