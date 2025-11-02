# 最近7天测验次数图表修复总结

## 问题描述
用户昨晚进行了一次测验，但在统计页面的"最近7天测验次数"图表中，相应日期下仍然显示为0，没有正确统计测验次数。

## 根本原因分析

### 1. 服务端数据格式不匹配
- **后端返回格式**：`{ success: true, data: { results: [...], pagination: {...} } }`
- **原同步逻辑期望**：`{ success: true, data: { articleId: [results] } }` (按文章分组的对象)
- **实际情况**：后端返回的是分页列表，需要前端自行按文章ID分组

### 2. 时间字段名称不一致
- **服务端字段**：`createdAt` (Sequelize模型的默认时间戳字段)
- **统计页期望**：`timestamp` (本地保存时使用的字段名)
- **结果**：统计页无法识别服务端的时间字段，导致所有测验记录的时间都被忽略

### 3. 数据结构转换缺失
- 原同步逻辑直接将服务端响应当作分组数据使用
- 缺少将平铺列表转换为按文章分组的Map结构的逻辑

## 修复方案

### 1. 修复服务端数据同步逻辑 (`stores/user.js`)

#### 正确解析后端响应格式
```javascript
// 兼容两种可能的响应格式
const rows = res.data?.data?.results || res.data?.data || []
```

#### 按文章ID分组并规范化字段
```javascript
const grouped = {}
rows.forEach((r) => {
  const aid = String(r.articleId ?? r.article?.id ?? r.article_id ?? '')
  if (!aid) return
  if (!grouped[aid]) grouped[aid] = []
  grouped[aid].push({
    // 规范化所有字段名，兼容多种可能的命名
    articleId: r.articleId ?? r.article?.id ?? r.article_id,
    totalQuestions: r.totalQuestions ?? r.total_questions,
    correctCount: r.correctCount ?? r.correct_count,
    scorePercentage: r.scorePercentage ?? r.score_percentage,
    timeSpentSeconds: r.timeSpentSeconds ?? r.time_spent_seconds ?? r.timeSpent ?? 0,
    // 关键：统一时间字段名为 timestamp
    timestamp: r.createdAt ?? r.created_at ?? r.timestamp
  })
})
```

### 2. 增强统计页时间字段兼容性 (`pages/stats/overview.vue`)

#### 支持多种时间字段名
```javascript
// 原代码只识别 timestamp
if (r?.timestamp) allResultsTimestamps.push(r.timestamp)

// 修复后兼容多种字段名
const ts = r?.timestamp || r?.createdAt || r?.created_at
if (ts) allResultsTimestamps.push(ts)
```

## 修复效果

### 修复前
- 服务端数据无法正确同步到本地testHistory
- 时间字段不匹配，统计页无法识别测验时间
- 最近7天图表始终显示0

### 修复后
- ✅ 正确解析服务端分页响应
- ✅ 按文章ID分组并规范化字段名
- ✅ 统一时间字段为timestamp，确保统计页能正确识别
- ✅ 最近7天图表正确显示测验次数
- ✅ 兼容本地存储和服务端数据的不同字段命名

## 验证方法

1. **登录后检查数据同步**
   - 打开开发者工具查看网络请求
   - 确认 `/users/me/test-results` 返回正确数据
   - 检查控制台是否有"从服务端同步测验历史完成"日志

2. **验证图表显示**
   - 进入统计页面
   - 查看"最近7天测验次数"图表
   - 确认昨晚的测验在对应日期显示为1

3. **测试新测验**
   - 完成一次新的测验
   - 立即查看统计页面
   - 确认新测验立即反映在图表中

## 注意事项

1. **时区问题**：如果用户在不同时区使用，可能需要进一步处理时区转换
2. **数据迁移**：现有用户需要重新登录一次以触发数据同步
3. **性能考虑**：大量历史数据的分组处理可能需要优化

## 相关文件

- `stores/user.js` - 修复服务端数据同步逻辑
- `pages/stats/overview.vue` - 增强时间字段兼容性
- `kaoyan_English/backend/controllers/userController.js` - 服务端接口（无需修改）
