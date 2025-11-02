const express = require('express');
const router = express.Router();
const {
  getArticleCategories,
  getAllArticles,
  getArticlesByCategory,
  getArticleById,
  searchArticles,
  updateArticleContent,
  createAnnotation,
  deleteAnnotation,
  getArticleAnnotations
} = require('../controllers/articleController');

// 导入认证中间件
const { authenticateToken } = require('./auth');

// 可选认证中间件 - 如果有token就验证，没有token也允许通过
const optionalAuth = (req, res, next) => {
  const token = req.cookies.auth_token || 
                (req.headers.authorization && req.headers.authorization.split(' ')[1]);
  
  if (!token) {
    // 没有token，继续执行但不设置user信息
    return next();
  }
  
  // 有token，但需要处理token无效的情况
  const jwt = require('jsonwebtoken');
  const { User } = require('../models');
  const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
  
  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) {
      // token无效，但不阻止访问，只是不设置user信息
      console.log('Optional auth: token invalid, continuing without user');
      return next();
    }

    // 验证用户是否仍然存在
    try {
      const user = await User.findByPk(decoded.userId);
      if (!user) {
        // 用户不存在，但不阻止访问
        console.log('Optional auth: user not found, continuing without user');
        return next();
      }

      req.user = decoded;
      next();
    } catch (error) {
      console.error('Optional auth: error verifying user:', error);
      // 出错了，但不阻止访问
      next();
    }
  });
};

// 获取所有文章分类
router.get('/categories', getArticleCategories);

// 获取所有文章
router.get('/', getAllArticles);

// 搜索文章
router.get('/search', searchArticles);

// 获取指定分类的文章列表
router.get('/category/:categoryName', getArticlesByCategory);

// 获取文章详情 (支持可选认证，用于显示用户标注)
router.get('/:id', optionalAuth, getArticleById);

// 更新文章内容 (管理端使用)
router.put('/:id/content', updateArticleContent);

// 标注管理路由
router.post('/annotations', authenticateToken, createAnnotation);
router.delete('/annotations/:id', authenticateToken, deleteAnnotation);
router.get('/:id/annotations', optionalAuth, getArticleAnnotations);

module.exports = router;