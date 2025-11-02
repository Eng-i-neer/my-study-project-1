const express = require('express');
const router = express.Router();
const {
  getTodayReviewCards,
  submitReview,
  getReviewStats,
  getReviewHistory,
  getUpcomingCards,
  createReviewCard
} = require('../controllers/fsrsController');

// 导入认证中间件
const { authenticateToken } = require('./auth');

// 所有 FSRS 路由都需要认证
router.use(authenticateToken);

// 获取今日需要复习的卡片
router.get('/today', getTodayReviewCards);

// 提交复习结果
router.post('/review', submitReview);

// 获取复习统计信息
router.get('/stats', getReviewStats);

// 获取复习历史
router.get('/history', getReviewHistory);

// 获取即将到期的卡片预览
router.get('/upcoming', getUpcomingCards);

// 创建新的复习卡片
router.post('/cards', createReviewCard);

module.exports = router;