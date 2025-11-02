const { ReviewCard, ReviewLog, User, Article, Annotation } = require('../models');
const { fsrs, createEmptyCard, Rating, State } = require('ts-fsrs');
const { Op } = require('sequelize');

// 创建 FSRS 实例
const f = fsrs();

/**
 * 获取今日需要复习的卡片
 */
const getTodayReviewCards = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: '请先登录'
      });
    }

    const now = new Date();
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    const reviewCards = await ReviewCard.findAll({
      where: {
        userId: req.user.userId,
        due: {
          [Op.lte]: todayEnd
        }
      },
      include: [
        {
          model: Article,
          as: 'article',
          attributes: ['id', 'title']
        },
        {
          model: Annotation,
          as: 'annotation',
          attributes: ['id', 'type', 'metadata']
        }
      ],
      order: [['due', 'ASC']],
      limit: 50 // 限制每次最多50张卡片
    });

    // 格式化数据，返回前端需要的所有字段
    const formattedCards = reviewCards.map(card => ({
      id: card.id,
      userId: card.userId,
      content: card.content,
      answer: card.answer,
      context: card.context,
      sourceType: card.sourceType,
      sourceId: card.sourceId,
      due: card.due,
      stability: card.stability,
      difficulty: card.difficulty,
      elapsedDays: card.elapsedDays,
      scheduledDays: card.scheduledDays,
      reps: card.reps,
      lapses: card.lapses,
      state: card.state,
      lastReview: card.lastReview,
      totalReviews: card.reps,
      correctReviews: card.reps - card.lapses,
      averageRating: 0, // 计算平均评级需要复杂查询，暂时返回0
      interval: card.scheduledDays,
      createdAt: card.createdAt,
      updatedAt: card.updatedAt
    }));

    // 前端期望直接返回卡片数组
    res.json({
      success: true,
      data: formattedCards
    });
  } catch (error) {
    console.error('获取复习卡片失败:', error);
    res.status(500).json({
      success: false,
      message: '获取复习卡片失败',
      error: error.message
    });
  }
};

/**
 * 提交复习结果
 */
const submitReview = async (req, res) => {
  try {
    const { cardId, rating, reviewTime, timeSpentMs } = req.body;

    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: '请先登录'
      });
    }

    if (!cardId || rating === undefined || rating < 1 || rating > 4) {
      return res.status(400).json({
        success: false,
        message: '参数错误：cardId 和 rating (1-4) 为必需参数'
      });
    }

    // 兼容前端发送的reviewTime(秒)和timeSpentMs(毫秒)
    const timeSpent = timeSpentMs || (reviewTime ? reviewTime * 1000 : 0);
    
    console.log('📝 提交复习:', { cardId, rating, reviewTime, timeSpentMs, timeSpent });

    // 获取卡片
    const reviewCard = await ReviewCard.findOne({
      where: {
        id: cardId,
        userId: req.user.userId
      }
    });

    if (!reviewCard) {
      return res.status(404).json({
        success: false,
        message: '卡片未找到'
      });
    }

    // 构建当前卡片状态给 FSRS
    const currentCard = {
      due: reviewCard.due,
      stability: reviewCard.stability,
      difficulty: reviewCard.difficulty,
      elapsed_days: reviewCard.elapsedDays,
      scheduled_days: reviewCard.scheduledDays,
      reps: reviewCard.reps,
      lapses: reviewCard.lapses,
      state: reviewCard.state,
      last_review: reviewCard.lastReview
    };

    // 使用 FSRS 计算下次复习
    const now = new Date();
    const scheduling = f.repeat(currentCard, now);
    
    // 获取对应评级的结果
    const selectedResult = scheduling[rating];
    if (!selectedResult) {
      return res.status(400).json({
        success: false,
        message: '无效的评级'
      });
    }

    const newCard = selectedResult.card;
    const log = selectedResult.log;

    // 记录复习历史
    await ReviewLog.create({
      cardId: reviewCard.id,
      userId: req.user.userId,
      rating: rating,
      state: log.state,
      due: log.due,
      stability: log.stability,
      difficulty: log.difficulty,
      elapsedDays: log.elapsed_days,
      lastElapsedDays: log.last_elapsed_days,
      scheduledDays: log.scheduled_days,
      reviewTime: now,
      timeSpentMs: timeSpent
    });

    // 更新卡片
    await reviewCard.update({
      due: newCard.due,
      stability: newCard.stability,
      difficulty: newCard.difficulty,
      elapsedDays: newCard.elapsed_days,
      scheduledDays: newCard.scheduled_days,
      reps: newCard.reps,
      lapses: newCard.lapses,
      state: newCard.state,
      lastReview: now,
      updatedAt: now
    });

    // 计算下次复习间隔天数
    const nextReviewDays = Math.round((newCard.due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    res.json({
      success: true,
      message: '复习提交成功',
      data: {
        cardId: reviewCard.id,
        rating: rating,
        nextReviewDate: newCard.due,
        nextReviewDays: nextReviewDays,
        newState: newCard.state,
        stability: newCard.stability.toFixed(2),
        difficulty: newCard.difficulty.toFixed(2),
        totalReps: newCard.reps,
        totalLapses: newCard.lapses
      }
    });
  } catch (error) {
    console.error('提交复习失败:', error);
    res.status(500).json({
      success: false,
      message: '提交复习失败',
      error: error.message
    });
  }
};

/**
 * 获取复习统计信息
 */
const getReviewStats = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: '请先登录'
      });
    }

    const userId = req.user.userId;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

    // 统计总卡片数
    const totalCards = await ReviewCard.count({
      where: { userId }
    });

    // 统计今日已复习卡片数 (总复习次数)
    const todayReviewedCards = await ReviewLog.count({
      where: {
        userId,
        reviewTime: {
          [Op.gte]: today,
          [Op.lt]: tomorrow
        }
      }
    });

    // 获取今日已复习的唯一卡片ID
    const reviewedTodayLogs = await ReviewLog.findAll({
      where: {
        userId,
        reviewTime: {
          [Op.gte]: today,
          [Op.lt]: tomorrow
        }
      },
      attributes: [[require('sequelize').fn('DISTINCT', require('sequelize').col('card_id')), 'cardId']],
      raw: true
    });
    const reviewedTodayUniqueCardIds = reviewedTodayLogs.map(log => log.cardId);
    const uniqueCardsReviewedTodayCount = reviewedTodayUniqueCardIds.length;

    // 获取今日仍需复习且今天未复习过的卡片数
    const dueAndNotReviewedCount = await ReviewCard.count({
      where: {
        userId,
        due: {
          [Op.lte]: tomorrow
        },
        id: {
          [Op.notIn]: reviewedTodayUniqueCardIds.length > 0 ? reviewedTodayUniqueCardIds : [-1]
        }
      }
    });

    // 今日总共需要复习的卡片数 = 已复习的唯一卡片数 + 仍需复习的卡片数
    const todayDueCards = dueAndNotReviewedCount + uniqueCardsReviewedTodayCount;
    
    // 今日初始应该复习的卡片总数（用于前端显示固定目标）
    // 这个数值应该包括所有今天曾经到期的卡片，不管现在是否还需要复习
    const todayInitialDueCards = await ReviewCard.count({
      where: {
        userId,
        [Op.or]: [
          // 当前仍需复习的卡片
          { due: { [Op.lte]: tomorrow } },
          // 今天已经复习过的卡片（不管现在due是什么）
          { id: { [Op.in]: reviewedTodayUniqueCardIds.length > 0 ? reviewedTodayUniqueCardIds : [-1] } }
        ]
      }
    });

    // 按状态统计卡片
    const stateStats = await ReviewCard.findAll({
      where: { userId },
      attributes: [
        'state',
        [require('sequelize').fn('COUNT', '*'), 'count']
      ],
      group: ['state'],
      raw: true
    });

    const stateStatsFormatted = {
      New: 0,
      Learning: 0,
      Review: 0,
      Relearning: 0
    };

    const stateNames = ['New', 'Learning', 'Review', 'Relearning'];
    stateStats.forEach(stat => {
      if (stat.state >= 0 && stat.state < stateNames.length) {
        stateStatsFormatted[stateNames[stat.state]] = parseInt(stat.count);
      }
    });

    // 获取最近7天的复习统计
    const sevenDaysAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const recentLogs = await ReviewLog.findAll({
      where: {
        userId,
        reviewTime: {
          [Op.gte]: sevenDaysAgo
        }
      },
      attributes: [
        [require('sequelize').fn('DATE', require('sequelize').col('review_time')), 'date'],
        [require('sequelize').fn('COUNT', '*'), 'count'],
        [require('sequelize').fn('AVG', require('sequelize').col('rating')), 'avgRating']
      ],
      group: [require('sequelize').fn('DATE', require('sequelize').col('review_time'))],
      order: [['date', 'ASC']],
      raw: true
    });

    // 计算连续复习天数
    const calculateStreakDays = async () => {
      try {
        // 查询用户所有的复习日期（去重，按日期降序排列）
        const reviewDates = await ReviewLog.findAll({
          where: { userId },
          attributes: [
            [require('sequelize').fn('DATE', require('sequelize').col('review_time')), 'reviewDate']
          ],
          group: [require('sequelize').fn('DATE', require('sequelize').col('review_time'))],
          order: [[require('sequelize').fn('DATE', require('sequelize').col('review_time')), 'DESC']],
          raw: true
        });

        if (reviewDates.length === 0) {
          return 0;
        }

        // 获取今天和昨天的日期字符串（YYYY-MM-DD 格式）
        const todayStr = new Date(today.getFullYear(), today.getMonth(), today.getDate())
          .toLocaleDateString('en-CA');
        const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
        const yesterdayStr = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate())
          .toLocaleDateString('en-CA');

        // 提取日期字符串数组并格式化
        const dateStrings = reviewDates.map(row => {
          const date = new Date(row.reviewDate);
          return date.toLocaleDateString('en-CA');
        });
        
        // 检查最新的复习日期
        const latestDate = dateStrings[0];
        
        // 如果最新复习日期既不是今天也不是昨天，连续天数为0
        if (latestDate !== todayStr && latestDate !== yesterdayStr) {
          return 0;
        }

        // 开始计算连续天数
        let streakDays = 0;
        let expectedDate = new Date(latestDate + 'T00:00:00');

        // 遍历日期列表，计算连续天数
        for (const dateStr of dateStrings) {
          const expectedDateStr = expectedDate.toLocaleDateString('en-CA');
          
          if (dateStr === expectedDateStr) {
            // 日期匹配，连续天数+1
            streakDays++;
            // 期望日期往前推一天
            expectedDate = new Date(expectedDate.getTime() - 24 * 60 * 60 * 1000);
          } else {
            // 日期不匹配，连续中断
            break;
          }
        }

        return streakDays;
      } catch (error) {
        console.error('计算连续天数失败:', error);
        return 0;
      }
    };

    const streakDays = await calculateStreakDays();

    res.json({
      success: true,
      data: {
        totalCards,
        todayDueCards,
        todayInitialDueCards, // 今日初始需要复习的卡片总数（固定目标）
        todayPendingCards: dueAndNotReviewedCount, // 今日待复习的卡片数（还未复习的）
        todayReviewedCards,
        todayReviewedUniqueCards: uniqueCardsReviewedTodayCount, // 今日已复习的唯一卡片数
        completionRate: todayInitialDueCards > 0 ? ((uniqueCardsReviewedTodayCount / todayInitialDueCards) * 100).toFixed(0) : '100',
        stateStats: stateStatsFormatted,
        recentActivity: recentLogs,
        streakDays: streakDays
      }
    });
  } catch (error) {
    console.error('获取复习统计失败:', error);
    res.status(500).json({
      success: false,
      message: '获取复习统计失败',
      error: error.message
    });
  }
};

/**
 * 获取复习历史
 */
const getReviewHistory = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: '请先登录'
      });
    }

    const { page = 1, limit = 20, cardId } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = {
      userId: req.user.userId
    };

    if (cardId) {
      whereClause.cardId = cardId;
    }

    const { count, rows: reviewLogs } = await ReviewLog.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: ReviewCard,
          as: 'reviewCard',
          attributes: ['id', 'content'],
          include: [
            {
              model: Article,
              as: 'article',
              attributes: ['title', 'id']
            }
          ]
        }
      ],
      order: [['reviewTime', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    // 格式化数据
    const formattedLogs = reviewLogs.map(log => ({
      id: log.id,
      cardId: log.cardId,
      cardContent: log.reviewCard?.content || '',
      articleTitle: log.reviewCard?.article?.title || '',
      rating: log.rating,
      ratingName: ['', 'Again', 'Hard', 'Good', 'Easy'][log.rating],
      state: log.state,
      stateName: ['New', 'Learning', 'Review', 'Relearning'][log.state],
      elapsedDays: log.elapsedDays,
      scheduledDays: log.scheduledDays,
      reviewTime: log.reviewTime,
      timeSpentMs: log.timeSpentMs
    }));

    res.json({
      success: true,
      data: {
        logs: formattedLogs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          totalPages: Math.ceil(count / limit)
        }
      }
    });
  } catch (error) {
    console.error('获取复习历史失败:', error);
    res.status(500).json({
      success: false,
      message: '获取复习历史失败',
      error: error.message
    });
  }
};

/**
 * 获取即将到期的卡片预览
 */
const getUpcomingCards = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: '请先登录'
      });
    }

    const { days = 7 } = req.query;
    const now = new Date();
    const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    const upcomingCards = await ReviewCard.findAll({
      where: {
        userId: req.user.userId,
        due: {
          [Op.between]: [now, futureDate]
        }
      },
      include: [
        {
          model: Article,
          as: 'article',
          attributes: ['title', 'id']
        }
      ],
      order: [['due', 'ASC']],
      limit: 100
    });

    // 按日期分组
    const cardsByDate = {};
    upcomingCards.forEach(card => {
      const dateKey = card.due.toISOString().split('T')[0];
      if (!cardsByDate[dateKey]) {
        cardsByDate[dateKey] = [];
      }
      cardsByDate[dateKey].push({
        id: card.id,
        content: card.content.substring(0, 100) + (card.content.length > 100 ? '...' : ''),
        articleTitle: card.article?.title || '',
        state: card.state,
        reps: card.reps
      });
    });

    res.json({
      success: true,
      data: {
        cardsByDate,
        totalCount: upcomingCards.length,
        dateRange: {
          from: now.toISOString().split('T')[0],
          to: futureDate.toISOString().split('T')[0]
        }
      }
    });
  } catch (error) {
    console.error('获取即将到期卡片失败:', error);
    res.status(500).json({
      success: false,
      message: '获取即将到期卡片失败',
      error: error.message
    });
  }
};

/**
 * 创建新的复习卡片
 */
const createReviewCard = async (req, res) => {
  try {
    const { content, answer, context, sourceType, sourceId } = req.body;

    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: '请先登录'
      });
    }

    if (!content) {
      return res.status(400).json({
        success: false,
        message: '卡片内容不能为空'
      });
    }

    if (!sourceId) {
      return res.status(400).json({
        success: false,
        message: '必须提供文章ID'
      });
    }

    console.log('📝 创建复习卡片 - 收到参数:', { 
      content: content?.substring(0, 50), 
      context: context?.substring(0, 50),
      sourceType, 
      sourceId, 
      userId: req.user.userId 
    });

    // 先创建annotation记录（如果需要）
    let annotationId = null;
    if (sourceType === 'annotation') {
      console.log('🔖 开始创建annotation记录...');
      const annotation = await Annotation.create({
        userId: req.user.userId,
        articleId: sourceId,
        fromPos: 0,
        toPos: 0,
        type: 'highlight',
        metadata: JSON.stringify({ text: content })
      });
      annotationId = annotation.id;
      console.log('✅ Annotation创建成功, ID:', annotationId);
    } else {
      console.log('ℹ️ sourceType不是annotation，跳过annotation创建');
    }
    
    console.log('📋 准备创建ReviewCard，参数:', { 
      annotationId, 
      articleId: sourceId,
      hasContent: !!content,
      hasUserId: !!req.user.userId
    });

    // 创建空白的 FSRS 卡片（新卡片）
    const emptyCard = createEmptyCard();
    const now = new Date();
    
    // 使用 FSRS 初始化新卡片
    // 对于新卡片，我们希望它立即可复习，所以设置due为当前时间
    const newCard = await ReviewCard.create({
      userId: req.user.userId,
      annotationId: annotationId, // 使用实际的annotationId，不设置默认值
      articleId: sourceId, // 使用sourceId作为articleId
      content: content,
      answer: answer || '正在生成翻译...',
      context: context || '',
      due: now, // 新卡片立即可复习
      stability: emptyCard.stability,
      difficulty: emptyCard.difficulty,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      state: State.New,
      lastReview: null
    });

    console.log('复习卡片创建成功:', newCard.id);

    // 如果需要生成翻译，异步调用（不阻塞响应）
    if (!answer || answer === '正在生成翻译...') {
      // 异步生成翻译
      generateTranslation(newCard.id, context || content).catch(error => {
        console.error('生成翻译失败:', error);
      });
    }

    res.json({
      success: true,
      data: {
        id: newCard.id,
        content: newCard.content,
        answer: newCard.answer,
        context: newCard.context,
        due: newCard.due,
        state: newCard.state,
        createdAt: newCard.createdAt
      },
      message: '复习卡片创建成功'
    });

  } catch (error) {
    console.error('❌ 创建复习卡片失败:', error);
    console.error('错误详情:', {
      name: error.name,
      message: error.message,
      errors: error.errors?.map(e => ({
        path: e.path,
        value: e.value,
        message: e.message
      }))
    });
    res.status(500).json({
      success: false,
      message: '创建复习卡片失败',
      error: error.message
    });
  }
};

/**
 * 异步生成翻译（辅助函数）
 */
async function generateTranslation(cardId, text) {
  try {
    // 这里可以调用LLM API生成翻译
    // 简单起见，先用占位符
    // 实际项目中应该调用豆包或其他翻译API
    
    // 模拟延迟
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 更新卡片答案
    // 这里应该调用实际的翻译服务
    const translation = `翻译: ${text}`;
    
    await ReviewCard.update(
      { answer: translation },
      { where: { id: cardId } }
    );
    
    console.log(`卡片 ${cardId} 翻译生成完成`);
  } catch (error) {
    console.error(`生成卡片 ${cardId} 翻译失败:`, error);
  }
}

module.exports = {
  getTodayReviewCards,
  submitReview,
  getReviewStats,
  getReviewHistory,
  getUpcomingCards,
  createReviewCard
};