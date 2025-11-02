const { User, Category, Article, Paragraph, Question, Option, Annotation, ReviewCard } = require('../models');
const { Op } = require('sequelize');
const { fsrs, createEmptyCard } = require('ts-fsrs');
const { getContextTranslation } = require('./llmController');
const { extractFromContent } = require('../utils/contentExtractor');

// FSRS 实例
const f = fsrs();

/**
 * 从文章中提取上下文（仅包含选中文本所在的当前句子）
 * @param {string} fullText - 完整的文章文本
 * @param {number} fromPos - 选中文本的起始位置
 * @param {number} toPos - 选中文本的结束位置
 * @param {string} selectedText - 选中的文本
 * @returns {string} - 包含选中文本的当前句子
 */
const extractContext = (fullText, fromPos, toPos, selectedText) => {
  try {
    // 按句号、问号、感叹号分割成句子
    const sentences = fullText.split(/[.!?]\s+/).filter(s => s.trim().length > 0);
    
    // 找到包含选中文本的句子
    let targetSentenceIndex = -1;
    let targetSentence = '';
    
    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i].trim();
      if (sentence.includes(selectedText.trim())) {
        targetSentenceIndex = i;
        targetSentence = sentence;
        break;
      }
    }
    
    if (targetSentenceIndex === -1) {
      // 如果没有找到完整句子，返回选中文本周围的字符
      const start = Math.max(0, fromPos - 200);
      const end = Math.min(fullText.length, toPos + 200);
      return fullText.substring(start, end).trim();
    }
    
    // 只返回当前句子
    return targetSentence.trim() + (targetSentence.trim().endsWith('.') || targetSentence.trim().endsWith('!') || targetSentence.trim().endsWith('?') ? '' : '.');
    
  } catch (error) {
    console.error('提取上下文失败:', error);
    // 如果出错，返回选中文本周围的字符
    const start = Math.max(0, fromPos - 100);
    const end = Math.min(fullText.length, toPos + 100);
    return fullText.substring(start, end).trim();
  }
};

/**
 * 获取所有文章分类（层级结构）
 */
const getArticleCategories = async (req, res) => {
  try {
    // 获取根分类及其子分类
    const rootCategories = await Category.findAll({
      where: { parentId: null },
      include: [{
        model: Category,
        as: 'children',
        include: [{
          model: Article,
          as: 'articles',
          attributes: ['id', 'title', 'textNo'],
          required: false
        }],
        order: [['sortOrder', 'ASC']]
      }],
      order: [['sortOrder', 'ASC']]
    });

    res.json({
      success: true,
      data: rootCategories
    });
  } catch (error) {
    console.error('获取分类失败:', error);
    res.status(500).json({
      success: false,
      message: '获取分类失败',
      error: error.message
    });
  }
};

/**
 * 获取所有文章（用于前端初始化 - 轻量级版本）
 */
const getAllArticles = async (req, res) => {
  try {
    const articles = await Article.findAll({
      attributes: ['id', 'title', 'textNo'], // 添加 textNo 字段
      include: [
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name', 'description', 'parentId'], // 增加层级信息
          include: [{
            model: Category,
            as: 'parent',
            attributes: ['id', 'name', 'description']
          }]
        }
      ],
      order: [['textNo', 'ASC']]
    });

    // 格式化为轻量级数据
    const formattedArticles = articles.map(article => ({
      id: article.id,
      title: article.title,
      textNo: article.textNo,
      categoryKey: article.category?.name || 'unknown',
      categoryId: article.category?.id,
      parentCategoryKey: article.category?.parent?.name || null,
      categoryHierarchy: article.category?.parent ? 
        `${article.category.parent.description} > ${article.category.description}` : 
        article.category?.description
    }));

    res.json({
      success: true,
      data: formattedArticles
    });
  } catch (error) {
    console.error('获取文章列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取文章列表失败',
      error: error.message
    });
  }
};

/**
 * 根据分类获取文章
 */
const getArticlesByCategory = async (req, res) => {
  try {
    const { categoryName } = req.params;

    const whereClause = {};
    
    // 构建查询条件
    const includeCategory = {
      model: Category,
      as: 'category',
      where: { name: categoryName },
      attributes: ['name', 'description']
    };

    const articles = await Article.findAll({
      where: whereClause,
      include: [
        includeCategory,
        {
          model: Question,
          as: 'questions',
          attributes: ['id', 'questionIdStr', 'questionText', 'correctAnswer', 'explanation', 'questionType'],
          include: [{
            model: Option,
            as: 'options',
            attributes: ['optionLetter', 'optionText'],
            order: [['optionLetter', 'ASC']]
          }]
        }
      ],
      order: [['title', 'ASC']]
    });

    // 转换数据格式
    const formattedArticles = articles.map(article => {
      // 从 TipTap content 中提取文本
      const { englishText, chineseText } = extractFromContent(article.content);

      const questions = article.questions.map(question => ({
        id: question.questionIdStr,
        text: question.questionText,
        options: question.options.map(option => ({
          id: option.optionLetter.toLowerCase(),
          text: option.optionText
        })),
        correctAnswer: question.correctAnswer?.toLowerCase(),
        explanation: question.explanation,
        questionType: question.questionType
      }));

      return {
        id: article.id,
        title: article.title,
        categoryKey: categoryName,
        englishText,
        chineseText,
        questions
      };
    });

    res.json({
      success: true,
      data: formattedArticles
    });
  } catch (error) {
    console.error('根据分类获取文章失败:', error);
    res.status(500).json({
      success: false,
      message: '根据分类获取文章失败',
      error: error.message
    });
  }
};

/**
 * 根据ID获取单篇文章详情 (TipTap 格式)
 */
const getArticleById = async (req, res) => {
  try {
    const { id } = req.params;

    const article = await Article.findOne({
      where: { id: id },
      include: [
        {
          model: Category,
          as: 'category',
          attributes: ['name', 'description']
        },
        {
          model: Question,
          as: 'questions',
          attributes: ['id', 'questionIdStr', 'questionText', 'correctAnswer', 'explanation', 'questionType'],
          include: [{
            model: Option,
            as: 'options',
            attributes: ['optionLetter', 'optionText'],
            order: [['optionLetter', 'ASC']]
          }]
        },
        {
          model: Annotation,
          as: 'annotations',
          attributes: ['id', 'fromPos', 'toPos', 'type', 'metadata'],
          where: req.user ? { userId: req.user.userId } : {},
          required: false
        }
      ]
    });

    if (!article) {
      return res.status(404).json({
        success: false,
        message: '文章未找到'
      });
    }

    // 格式化问题数据
    const questions = article.questions.map(question => ({
      id: question.questionIdStr,
      text: question.questionText,
      options: question.options.map(option => ({
        id: option.optionLetter.toLowerCase(),
        text: option.optionText
      })),
      correctAnswer: question.correctAnswer?.toLowerCase(),
      explanation: question.explanation,
      questionType: question.questionType
    }));

    // 格式化标注数据
    const annotations = article.annotations.map(annotation => ({
      id: annotation.id,
      fromPos: annotation.fromPos,
      toPos: annotation.toPos,
      type: annotation.type,
      metadata: annotation.metadata
    }));

    // 主要响应数据 - 使用TipTap JSON格式
    const formattedArticle = {
      id: article.id,
      title: article.title,
      categoryKey: article.category?.name || '',
      content: article.content, // TipTap JSON 格式的文章内容
      questions,
      annotations
    };

    // 为了兼容性，仍然提供旧格式的文本数据
    if (article.content) {
      const { englishText, chineseText } = extractFromContent(article.content);
      formattedArticle.englishText = englishText;
      formattedArticle.chineseText = chineseText;
    }

    res.json({
      success: true,
      data: formattedArticle
    });
  } catch (error) {
    console.error('获取文章详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取文章详情失败',
      error: error.message
    });
  }
};

/**
 * 搜索文章
 */
const searchArticles = async (req, res) => {
  try {
    const { keyword, category } = req.query;

    const whereClause = {};
    const includeCategory = {
      model: Category,
      as: 'category',
      attributes: ['name', 'description']
    };

    // 关键词搜索
    if (keyword) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${keyword}%` } },
        { title: { [Op.like]: `%${keyword}%` } }
      ];
    }

    // 分类筛选
    if (category) {
      includeCategory.where = { name: category };
    }

    const articles = await Article.findAll({
      where: whereClause,
      include: [
        includeCategory,
        {
          model: Question,
          as: 'questions',
          attributes: ['id', 'questionIdStr', 'questionText', 'correctAnswer', 'explanation', 'questionType'],
          include: [{
            model: Option,
            as: 'options',
            attributes: ['optionLetter', 'optionText'],
            order: [['optionLetter', 'ASC']]
          }]
        }
      ],
      order: [['title', 'ASC']]
    });

    // 转换数据格式
    const formattedArticles = articles.map(article => {
      // 从 TipTap content 中提取文本
      const { englishText, chineseText } = extractFromContent(article.content);

      const questions = article.questions.map(question => ({
        id: question.questionIdStr,
        text: question.questionText,
        options: question.options.map(option => ({
          id: option.optionLetter.toLowerCase(),
          text: option.optionText
        })),
        correctAnswer: question.correctAnswer?.toLowerCase(),
        explanation: question.explanation,
        questionType: question.questionType
      }));

      return {
        id: article.id,
        title: article.title,
        categoryKey: article.category?.name,
        englishText,
        chineseText,
        questions
      };
    });

    res.json({
      success: true,
      data: formattedArticles,
      count: formattedArticles.length
    });
  } catch (error) {
    console.error('搜索文章失败:', error);
    res.status(500).json({
      success: false,
      message: '搜索文章失败',
      error: error.message
    });
  }
};

/**
 * 更新文章内容 (管理端使用)
 */
const updateArticleContent = async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!content || typeof content !== 'object') {
      return res.status(400).json({
        success: false,
        message: '无效的内容格式，必须是TipTap JSON对象'
      });
    }

    const article = await Article.findOne({
      where: { id: id }
    });

    if (!article) {
      return res.status(404).json({
        success: false,
        message: '文章未找到'
      });
    }

    await article.update({
      content: JSON.stringify(content)
    });

    res.json({
      success: true,
      message: '文章内容更新成功',
      data: {
        id: article.id,
        title: article.title
      }
    });
  } catch (error) {
    console.error('更新文章内容失败:', error);
    res.status(500).json({
      success: false,
      message: '更新文章内容失败',
      error: error.message
    });
  }
};

/**
 * 创建新标注 (需要登录，集成 FSRS 卡片创建)
 */
const createAnnotation = async (req, res) => {
  try {
    const { articleId, fromPos, toPos, type, metadata, context } = req.body;

    if (!articleId || fromPos === undefined || toPos === undefined || !type) {
      return res.status(400).json({
        success: false,
        message: '缺少必要参数：articleId, fromPos, toPos, type'
      });
    }

    // 验证用户是否登录
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: '请先登录'
      });
    }

    // 验证文章是否存在
    const article = await Article.findOne({
      where: { id: articleId }
    });

    if (!article) {
      return res.status(404).json({
        success: false,
        message: '文章未找到'
      });
    }

    // 创建标注
    const annotation = await Annotation.create({
      userId: req.user.userId,
      articleId: article.id,
      fromPos,
      toPos,
      type,
      metadata: metadata || null
    });

    // 如果标注类型是高亮，并且包含文本内容，创建 FSRS 复习卡片
    if (type === 'highlight' && metadata && metadata.text) {
      try {
        // 使用前端传递的 context，如果没有传递则使用旧的提取方式
        let contextToUse = context;
        
        if (!contextToUse) {
          console.warn('前端未传递context，使用后端提取方式（不推荐）');
          // 从 TipTap content 中构建完整文章文本
          const { englishFullText } = extractFromContent(article.content);
          const fullText = englishFullText;
          // 提取上下文
          contextToUse = extractContext(fullText, fromPos, toPos, metadata.text);
        } else {
          console.log(`使用前端传递的上下文: "${contextToUse.substring(0, 100)}..."`);
        }

        // 创建空的 FSRS 卡片
        const emptyCard = createEmptyCard();
        const now = new Date();

        // 创建复习卡片（先使用默认答案）
        const reviewCard = await ReviewCard.create({
          userId: req.user.userId,
          annotationId: annotation.id,
          articleId: article.id,
          content: metadata.text.trim(),
          context: contextToUse,
          answer: '正在生成翻译...', // 临时答案
          
          // FSRS 初始状态
          due: emptyCard.due || now,
          stability: emptyCard.stability || 0,
          difficulty: emptyCard.difficulty || 0,
          elapsedDays: emptyCard.elapsed_days || 0,
          scheduledDays: emptyCard.scheduled_days || 0,
          reps: emptyCard.reps || 0,
          lapses: emptyCard.lapses || 0,
          state: emptyCard.state || 0,
          lastReview: emptyCard.last_review || null
        });

        console.log(`创建 FSRS 卡片成功: ${reviewCard.id}, 内容: "${metadata.text}"`);

        // 异步调用大模型获取翻译（不阻塞响应）
        setImmediate(async () => {
          try {
            console.log(`开始异步翻译，卡片ID: ${reviewCard.id}`);
            const translation = await getContextTranslation(contextToUse, metadata.text.trim());
            
            // 更新复习卡片的答案
            await reviewCard.update({
              answer: translation
            });
            
            console.log(`翻译更新成功，卡片ID: ${reviewCard.id}, 翻译: ${translation.substring(0, 100)}...`);
          } catch (translationError) {
            console.error(`异步翻译失败，卡片ID: ${reviewCard.id}`, translationError);
            
            // 更新为默认答案
            await reviewCard.update({
              answer: '请自行判断翻译正确性'
            });
          }
        });

      } catch (fsrsError) {
        console.error('创建 FSRS 卡片失败，但标注创建成功:', fsrsError);
        // 不影响标注创建的成功响应
      }
    }

    res.json({
      success: true,
      message: '标注创建成功',
      data: {
        id: annotation.id,
        articleId: article.id,
        fromPos: annotation.fromPos,
        toPos: annotation.toPos,
        type: annotation.type,
        metadata: annotation.metadata
      }
    });
  } catch (error) {
    console.error('创建标注失败:', error);
    res.status(500).json({
      success: false,
      message: '创建标注失败',
      error: error.message
    });
  }
};

/**
 * 删除标注 (需要登录，只能删除自己的标注)
 * 同时会删除关联的复习卡片
 */
const deleteAnnotation = async (req, res) => {
  const t = await Annotation.sequelize.transaction();
  try {
    const { id } = req.params;

    // 验证用户是否登录
    if (!req.user || !req.user.userId) {
      await t.rollback();
      return res.status(401).json({
        success: false,
        message: '请先登录'
      });
    }

    const annotation = await Annotation.findOne({
      where: {
        id: id,
        userId: req.user.userId // 只能删除自己的标注
      },
      transaction: t
    });

    if (!annotation) {
      await t.rollback();
      return res.status(404).json({
        success: false,
        message: '标注未找到或无权限删除'
      });
    }

    // 先删除关联的复习卡片（数据库容错）
    await ReviewCard.destroy({
      where: {
        userId: req.user.userId,
        annotationId: id
      },
      transaction: t
    });

    // 再删除标注
    await annotation.destroy({ transaction: t });

    // 提交事务
    await t.commit();

    res.json({
      success: true,
      message: '标注及关联的复习卡片删除成功'
    });
  } catch (error) {
    // 回滚事务
    await t.rollback();
    console.error('删除标注失败:', error);
    res.status(500).json({
      success: false,
      message: '删除标注失败',
      error: error.message
    });
  }
};

/**
 * 获取文章的所有标注 (只返回当前用户的标注)
 */
const getArticleAnnotations = async (req, res) => {
  try {
    const { id } = req.params;

    const article = await Article.findOne({
      where: { id: id }
    });

    if (!article) {
      return res.status(404).json({
        success: false,
        message: '文章未找到'
      });
    }

    // 构建查询条件
    const whereClause = { articleId: article.id };
    
    // 如果用户已登录，只返回该用户的标注；如果未登录，返回空数组
    if (req.user && req.user.userId) {
      whereClause.userId = req.user.userId;
    } else {
      // 未登录用户返回空标注列表
      return res.json({
        success: true,
        data: []
      });
    }

    const annotations = await Annotation.findAll({
      where: whereClause,
      order: [['fromPos', 'ASC']]
    });

    const formattedAnnotations = annotations.map(annotation => ({
      id: annotation.id,
      fromPos: annotation.fromPos,
      toPos: annotation.toPos,
      type: annotation.type,
      metadata: annotation.metadata
    }));

    res.json({
      success: true,
      data: formattedAnnotations
    });
  } catch (error) {
    console.error('获取文章标注失败:', error);
    res.status(500).json({
      success: false,
      message: '获取文章标注失败',
      error: error.message
    });
  }
};

module.exports = {
  getArticleCategories,
  getAllArticles,
  getArticlesByCategory,
  getArticleById,
  searchArticles,
  updateArticleContent,
  createAnnotation,
  deleteAnnotation,
  getArticleAnnotations
};