const { Article, Category, ReviewCard, ReviewLog, QuizResult } = require('../models');
const { Op, fn, col, literal } = require('sequelize');

// 综合统计概览（需要登录）
const getOverview = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(401).json({ success: false, message: '请先登录' });
    }

    const userId = req.user.userId;

    // 总文章数
    const totalArticles = await Article.count();

    // Quiz 概览
    const quizDistinctArticles = await QuizResult.count({
      where: { userId },
      distinct: true,
      col: 'article_id'
    });

    const avgQuizScoreRow = await QuizResult.findOne({
      where: { userId },
      attributes: [[fn('AVG', col('score_percentage')), 'avgScore']],
      raw: true
    });
    const avgQuizScore = avgQuizScoreRow && avgQuizScoreRow.avgScore ? Math.round(Number(avgQuizScoreRow.avgScore)) : 0;

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const quizRecent = await QuizResult.findAll({
      where: { userId, createdAt: { [Op.gte]: sevenDaysAgo } },
      attributes: [
        [fn('DATE', col('created_at')), 'date'],
        [fn('COUNT', literal('*')), 'count'],
        [fn('AVG', col('score_percentage')), 'avgScore']
      ],
      group: [fn('DATE', col('created_at'))],
      order: [[literal('date'), 'ASC']],
      raw: true
    });

    // FSRS 概览（复用已有统计的一部分）
    // 今日初始/待复习、状态分布、最近7天记录
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

    // 今日已复习唯一卡片
    const reviewedTodayLogs = await ReviewLog.findAll({
      where: { userId, reviewTime: { [Op.gte]: today, [Op.lt]: tomorrow } },
      attributes: [[fn('DISTINCT', col('card_id')), 'cardId']],
      raw: true
    });
    const reviewedTodayUniqueCardIds = reviewedTodayLogs.map(l => l.cardId);

    const dueAndNotReviewedCount = await ReviewCard.count({
      where: { userId, due: { [Op.lte]: tomorrow }, id: { [Op.notIn]: reviewedTodayUniqueCardIds.length ? reviewedTodayUniqueCardIds : [-1] } }
    });

    const todayInitialDueCards = await ReviewCard.count({
      where: {
        userId,
        [Op.or]: [
          { due: { [Op.lte]: tomorrow } },
          { id: { [Op.in]: reviewedTodayUniqueCardIds.length ? reviewedTodayUniqueCardIds : [-1] } }
        ]
      }
    });

    const stateStatsRows = await ReviewCard.findAll({
      where: { userId },
      attributes: ['state', [fn('COUNT', literal('*')), 'count']],
      group: ['state'],
      raw: true
    });
    const stateStats = { New: 0, Learning: 0, Review: 0, Relearning: 0 };
    const stateNames = ['New', 'Learning', 'Review', 'Relearning'];
    stateStatsRows.forEach(r => { if (r.state >= 0 && r.state < stateNames.length) stateStats[stateNames[r.state]] = parseInt(r.count); });

    const sevenDaysAgoFsrs = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fsrsRecent = await ReviewLog.findAll({
      where: { userId, reviewTime: { [Op.gte]: sevenDaysAgoFsrs } },
      attributes: [[fn('DATE', col('review_time')), 'date'], [fn('COUNT', literal('*')), 'count']],
      group: [fn('DATE', col('review_time'))],
      order: [[literal('date'), 'ASC']],
      raw: true
    });

    // 覆盖率统计已移除，避免 only_full_group_by 错误
    // 前端用总数和已做数就能展示总体覆盖率；更细维度可后续补齐

    return res.json({
      success: true,
      data: {
        articles: { total: totalArticles },
        quiz: {
          completedArticles: quizDistinctArticles,
          averageScore: avgQuizScore,
          recent: quizRecent
        },
        fsrs: {
          todayInitialDueCards,
          todayPendingCards: dueAndNotReviewedCount,
          stateStats,
          recent: fsrsRecent
        }
      }
    });
  } catch (error) {
    console.error('获取综合统计失败:', error);
    return res.status(500).json({ success: false, message: '获取综合统计失败', error: error.message });
  }
};

module.exports = { getOverview };


