const express = require('express');
const router = express.Router();

const articlesRouter = require('./articles');
const llmRouter = require('./llm');
const authRouter = require('./auth');
const fsrsRouter = require('./fsrs');
const usersRouter = require('./users');
const statsRouter = require('./stats');

// API路由
router.use('/auth', authRouter);
router.use('/articles', articlesRouter);
router.use('/llm', llmRouter);
router.use('/fsrs', fsrsRouter);
router.use('/users', usersRouter);
router.use('/stats', statsRouter);

// 根路径
router.get('/', (req, res) => {
  res.json({
    message: '考研英语阅读理解平台 API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      articles: '/api/articles',
      categories: '/api/articles/categories',
      search: '/api/articles/search',
      llm: '/api/llm',
      fsrs: '/api/fsrs'
      , users: '/api/users'
      , stats: '/api/stats'
    }
  });
});

// 404处理
router.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API端点未找到',
    requestedPath: req.originalUrl
  });
});

module.exports = router;