# 首页迁移完成说明

## 已完成的工作

### 1. 核心文件创建
- ✅ `common/config.js` - 环境配置文件
- ✅ `common/api.js` - API 封装，适配 uni.request
- ✅ `stores/articles.js` - 文章 Pinia store
- ✅ `stores/user.js` - 用户 Pinia store
- ✅ `pages/home/home.vue` - 首页组件
- ✅ `pages/article/detail.vue` - 文章详情占位页面

### 2. 配置文件更新
- ✅ `pages.json` - 注册新页面，设置首页为启动页
- ✅ `uni.scss` - 添加全局 CSS 变量

### 3. 功能特性
- ✅ 完整的 Pinia 状态管理
- ✅ 与原 SPA 一致的统计逻辑
- ✅ 响应式设计，支持多端适配
- ✅ 模拟数据支持（当后端不可用时）
- ✅ 本地存储集成（生词本、测验历史等）

## 运行说明

### 启动项目
```bash
# 在 HBuilderX 中打开项目
# 或使用 CLI 运行
npm run dev:h5        # H5 版本
npm run dev:mp-weixin # 微信小程序
npm run dev:app       # App 版本
```

### 测试功能
1. **首页显示** - 应该看到欢迎页面和功能介绍
2. **统计数据** - 初次运行显示 0，有数据后会显示真实统计
3. **开始学习** - 点击后跳转到占位的文章详情页
4. **查看统计** - 显示"开发中"提示

## 后续开发建议

### 下一步迁移
1. **文章阅读页** (`pages/article/detail.vue`)
   - 迁移 `ArticleRenderer.vue` 组件
   - 实现标注功能
   - 集成 FSRS 复习系统

2. **复习页面** (`pages/review/review.vue`)
   - 迁移 `ReviewView.vue`
   - 实现复习卡片组件

3. **管理页面** (可选)
   - 文章编辑功能

### API 配置
- 修改 `common/config.js` 中的 `API_BASE_URL` 为实际后端地址
- 确保后端 CORS 配置允许 UniApp 访问

### 样式优化
- 根据实际需求调整 `uni.scss` 中的主题变量
- 优化不同平台的样式适配

## 技术架构

### 状态管理
- 使用 Pinia 替代原 SPA 的状态管理
- 保持与原项目相同的数据结构和计算逻辑

### API 层
- `uni.request` 替代 `axios`
- 自动添加 token 到请求头
- 统一错误处理

### 存储层
- `uni.getStorageSync/setStorageSync` 替代 `localStorage`
- 支持跨平台数据持久化

### 路由导航
- `uni.navigateTo` 替代 Vue Router
- 保持页面间参数传递

## 注意事项

1. **跨平台兼容性**
   - 使用 `uni-icons` 替代 FontAwesome
   - CSS 使用 rpx 单位适配不同屏幕
   - 避免使用平台特定的 API

2. **性能优化**
   - 图片资源建议放在 `static` 目录
   - 大数据列表考虑虚拟滚动
   - 合理使用组件懒加载

3. **调试建议**
   - H5 端可使用浏览器开发者工具
   - 小程序端使用对应平台的开发者工具
   - App 端建议真机调试
