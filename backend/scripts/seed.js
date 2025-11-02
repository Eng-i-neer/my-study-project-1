const fs = require('fs');
const path = require('path');
const { sequelize } = require('../config/db');
const { Category, Article, Paragraph, Question, Option } = require('../models');

// 分析命令行参数
const args = process.argv.slice(2);
const shouldReset = args.includes('--reset');
const shouldClear = args.includes('--clear');

// JSON数据目录路径
const HTML_DIR = path.join(__dirname, '../../html');
const ARTICLES_DIR = path.join(HTML_DIR, '英语阅读理解平台_files/articles');
const INDEX_FILE = path.join(HTML_DIR, '英语阅读理解平台_files/index.json');

// 分类映射
const CATEGORY_MAPPING = {
  'pg_eng1': {
    name: 'pg_eng1',
    description: '考研英语一'
  },
  'pg_eng2': {
    name: 'pg_eng2', 
    description: '考研英语二'
  }
};

// 清空所有数据
const clearAllData = async () => {
  console.log('🗑️  清空所有数据...');
  
  // 按照外键依赖顺序删除
  await Option.destroy({ where: {}, force: true });
  await Question.destroy({ where: {}, force: true });
  await Paragraph.destroy({ where: {}, force: true });
  await Article.destroy({ where: {}, force: true });
  await Category.destroy({ where: {}, force: true });
  
  console.log('✅ 所有数据已清空');
};

// 创建分类数据
const seedCategories = async () => {
  console.log('📝 创建分类数据...');
  
  const categories = Object.values(CATEGORY_MAPPING);
  
  for (const categoryData of categories) {
    await Category.findOrCreate({
      where: { name: categoryData.name },
      defaults: categoryData
    });
  }
  
  console.log(`✅ 创建了 ${categories.length} 个分类`);
};

// 解析文章内容为段落
const parseArticleContent = (englishText, chineseText) => {
  const englishParagraphs = englishText.split('\n\n').filter(p => p.trim());
  const chineseParagraphs = chineseText.split('\n\n').filter(p => p.trim());
  
  const paragraphs = [];
  const maxLength = Math.max(englishParagraphs.length, chineseParagraphs.length);
  
  for (let i = 0; i < maxLength; i++) {
    paragraphs.push({
      paragraphIndex: i + 1,
      englishParagraph: englishParagraphs[i] || '',
      chineseParagraph: chineseParagraphs[i] || ''
    });
  }
  
  return paragraphs;
};

// 导入单个文章
const importArticle = async (articleData, category) => {
  try {
    // 创建文章记录
    const [article, created] = await Article.findOrCreate({
      where: { title: articleData.title, categoryId: category.id },
      defaults: {
        title: articleData.title,
        categoryId: category.id
      }
    });

    if (!created) {
      return { success: true, article, existed: true };
    }

    // 解析并创建段落
    const paragraphs = parseArticleContent(articleData.englishText, articleData.chineseText);
    
    for (const paragraphData of paragraphs) {
      await Paragraph.create({
        articleId: article.id,
        ...paragraphData
      });
    }

    // 创建问题和选项
    if (articleData.questions && articleData.questions.length > 0) {
      for (const questionData of articleData.questions) {
        const question = await Question.create({
          questionIdStr: questionData.id,
          articleId: article.id,
          questionText: questionData.text,
          correctAnswer: questionData.correctAnswer,
          explanation: questionData.explanation,
          questionType: questionData.questionType,
          distractorAnalysis: questionData.distractorAnalysis || null
        });

        // 创建选项
        if (questionData.options && questionData.options.length > 0) {
          for (const optionData of questionData.options) {
            await Option.create({
              questionId: question.id,
              optionLetter: optionData.id,
              optionText: optionData.text
            });
          }
        }
      }
    }

    return { 
      success: true, 
      article, 
      paragraphCount: paragraphs.length, 
      questionCount: articleData.questions?.length || 0 
    };

  } catch (error) {
    return { 
      success: false, 
      error: error.message, 
      title: articleData.title 
    };
  }
};

// 导入所有文章数据
const seedArticles = async () => {
  console.log('📚 开始导入文章数据...');

  // 检查index.json是否存在
  if (!fs.existsSync(INDEX_FILE)) {
    console.error(`❌ 找不到索引文件: ${INDEX_FILE}`);
    return { totalArticles: 0, successCount: 0, failedArticles: [] };
  }

  // 读取索引文件
  const indexData = JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8'));
  
  let totalArticles = 0;
  let successCount = 0;
  let existedCount = 0;
  const failedArticles = [];

  // 遍历所有分类
  for (const [categoryKey, years] of Object.entries(indexData)) {
    const category = await Category.findOne({ where: { name: categoryKey } });
    if (!category) {
      console.error(`❌ 找不到分类: ${categoryKey}`);
      continue;
    }

    // 遍历所有年份
    for (const [year, articles] of Object.entries(years)) {
      // 遍历该年份的所有文章
      for (const articleInfo of articles) {
        totalArticles++;
        
        const articlePath = path.join(ARTICLES_DIR, articleInfo.path);
        
        if (!fs.existsSync(articlePath)) {
          failedArticles.push({
            path: articleInfo.path,
            title: `未知文章 (${articleInfo.path})`,
            error: '文章文件不存在',
            category: categoryKey
          });
          continue;
        }

        try {
          const articleData = JSON.parse(fs.readFileSync(articlePath, 'utf8'));
          const result = await importArticle(articleData, category);
          
          if (result.success) {
            if (result.existed) {
              existedCount++;
            } else {
              successCount++;
            }
          } else {
            failedArticles.push({
              path: articleInfo.path,
              title: result.title,
              error: result.error,
              category: categoryKey
            });
          }
        } catch (error) {
          failedArticles.push({
            path: articleInfo.path,
            title: `解析失败 (${articleInfo.path})`,
            error: error.message,
            category: categoryKey
          });
        }
      }
    }
  }

  console.log(`\n📊 导入统计:`);
  console.log(`   总文章数: ${totalArticles}`);
  console.log(`   成功导入: ${successCount}`);
  console.log(`   已存在: ${existedCount}`);
  console.log(`   失败数量: ${failedArticles.length}`);

  return { totalArticles, successCount, existedCount, failedArticles };
};

// 显示失败信息
const showFailedArticles = (failedArticles) => {
  if (failedArticles.length === 0) {
    console.log('\n🎉 所有文章都导入成功！');
    return;
  }

  console.log('\n❌ 导入失败的文章详情:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  failedArticles.forEach((failed, index) => {
    console.log(`\n${index + 1}. 📂 文件: ${failed.path}`);
    console.log(`   📄 标题: ${failed.title}`);
    console.log(`   📚 分类: ${failed.category}`);
    console.log(`   ⚠️  错误: ${failed.error}`);
  });
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
};

// 显示统计信息
const showStatistics = async () => {
  console.log('\n📊 数据库统计信息:');
  
  const categoryCount = await Category.count();
  const articleCount = await Article.count();
  const paragraphCount = await Paragraph.count();
  const questionCount = await Question.count();
  const optionCount = await Option.count();
  
  console.log(`   分类数量: ${categoryCount}`);
  console.log(`   文章数量: ${articleCount}`);
  console.log(`   段落数量: ${paragraphCount}`);
  console.log(`   问题数量: ${questionCount}`);
  console.log(`   选项数量: ${optionCount}`);
  
  // 按分类统计文章
  const categories = await Category.findAll({
    include: [{
      model: Article,
      as: 'articles',
      attributes: []
    }],
    attributes: [
      'name',
      'description',
      [sequelize.fn('COUNT', sequelize.col('articles.id')), 'articleCount']
    ],
    group: ['Category.id'],
    raw: true
  });
  
  console.log('\n   分类详情:');
  categories.forEach(cat => {
    console.log(`   - ${cat.description} (${cat.name}): ${cat.articleCount} 篇文章`);
  });
};

// 主函数
const main = async () => {
  try {
    console.log('🚀 开始数据库种子脚本...');
    console.log(`   重置模式: ${shouldReset}`);
    console.log(`   清空模式: ${shouldClear}`);

    // 连接数据库
    await sequelize.authenticate();
    console.log('✅ 数据库连接成功');

    // 同步模型
    await sequelize.sync({ force: shouldReset });
    console.log('✅ 数据库模型同步完成');

    if (shouldClear) {
      // 仅清空数据
      await clearAllData();
      console.log('🎉 数据清空完成');
      return;
    }

    if (shouldReset) {
      console.log('🔄 重置模式：将重建所有表和数据');
    }

    // 导入数据
    await seedCategories();
    const result = await seedArticles();
    
    // 显示统计
    await showStatistics();
    
    // 显示失败信息
    showFailedArticles(result.failedArticles);
    
    console.log('\n🎉 数据库种子脚本执行完成!');

  } catch (error) {
    console.error('❌ 种子脚本执行失败:', error);
    process.exit(1);
  } finally {
    await sequelize.close();
    console.log('🔌 数据库连接已关闭');
  }
};

// 执行主函数
if (require.main === module) {
  main();
}