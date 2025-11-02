const { QuizResult, Article, Category } = require('../models');
const { Op, fn, col, literal } = require('sequelize');

// 保存测验结果（使用鉴权中的 userId）
const saveTestResult = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(401).json({ success: false, message: '请先登录' });
    }

    const { articleId, totalQuestions, correctCount, scorePercentage, timeSpentSeconds } = req.body || {};

    if (!articleId || !Number.isInteger(totalQuestions) || !Number.isInteger(correctCount) || !Number.isInteger(scorePercentage)) {
      return res.status(400).json({ success: false, message: '缺少必要参数' });
    }

    const record = await QuizResult.create({
      userId: req.user.userId,
      articleId,
      totalQuestions,
      correctCount,
      scorePercentage,
      timeSpentSeconds: timeSpentSeconds || 0
    });

    return res.json({ success: true, data: record });
  } catch (error) {
    console.error('保存测验结果失败:', error);
    return res.status(500).json({ success: false, message: '保存测验结果失败', error: error.message });
  }
};

// 获取测验历史（分页）
const getTestHistory = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(401).json({ success: false, message: '请先登录' });
    }

    const page = parseInt(req.query.page || '1');
    const limit = parseInt(req.query.limit || '20');
    const offset = (page - 1) * limit;

    const { count, rows } = await QuizResult.findAndCountAll({
      where: { userId: req.user.userId },
      include: [{ model: Article, as: 'article', attributes: ['id', 'title'] }],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    return res.json({
      success: true,
      data: {
        results: rows,
        pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) }
      }
    });
  } catch (error) {
    console.error('获取测验历史失败:', error);
    return res.status(500).json({ success: false, message: '获取测验历史失败', error: error.message });
  }
};

module.exports = {
  saveTestResult,
  getTestHistory
};


