const mysql = require('mysql2/promise');
require('dotenv').config();

// 数据库连接配置
const dbConfig = {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
};

// 将段落文本数组转换为 TipTap JSON 对象的辅助函数
function buildTipTapJson(paragraphs) {
  const content = paragraphs.map(p => ({
    type: 'paragraph',
    // 将中文翻译作为段落的属性（attribute）存储
    attrs: {
      chinese_translation: p.chinese_paragraph || null,
    },
    content: [{
      type: 'text',
      text: p.english_paragraph || '',
    }],
  }));

  return {
    type: 'doc',
    content,
  };
}

async function main() {
  let connection;
  
  try {
    // 创建数据库连接
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ 数据库连接成功...');

    // 1. 获取所有文章的 ID
    const [articles] = await connection.query('SELECT id FROM articles');
    console.log(`📚 共找到 ${articles.length} 篇文章需要迁移...`);

    let successCount = 0;
    let skipCount = 0;
    let errorCount = 0;

    // 2. 遍历每篇文章
    for (const article of articles) {
      try {
        // 检查文章是否已经有content数据
        const [existingContent] = await connection.query(
          'SELECT content FROM articles WHERE id = ? AND content IS NOT NULL',
          [article.id]
        );

        if (existingContent.length > 0) {
          console.log(`⏭️  文章 ID: ${article.id} 已有content数据，跳过...`);
          skipCount++;
          continue;
        }

        // 3. 获取该文章的所有段落，并按顺序排序
        const [paragraphs] = await connection.query(
          'SELECT english_paragraph, chinese_paragraph FROM paragraphs WHERE article_id = ? ORDER BY paragraph_index ASC',
          [article.id]
        );

        if (paragraphs.length > 0) {
          // 4. 构建 TipTap JSON
          const tipTapJson = buildTipTapJson(paragraphs);

          // 5. 将生成的 JSON 更新回 articles 表
          await connection.query(
            'UPDATE articles SET content = ? WHERE id = ?',
            [JSON.stringify(tipTapJson), article.id]
          );
          
          console.log(`✅ 文章 ID: ${article.id} 迁移成功 (${paragraphs.length} 个段落)`);
          successCount++;
        } else {
          console.log(`⚠️  文章 ID: ${article.id} 没有段落内容，跳过...`);
          skipCount++;
        }
      } catch (error) {
        console.error(`❌ 文章 ID: ${article.id} 迁移失败:`, error.message);
        errorCount++;
      }
    }

    console.log('\n📊 迁移完成统计:');
    console.log(`✅ 成功迁移: ${successCount} 篇`);
    console.log(`⏭️  跳过: ${skipCount} 篇`);
    console.log(`❌ 失败: ${errorCount} 篇`);

    // 验证迁移结果
    if (successCount > 0) {
      console.log('\n🔍 验证迁移结果...');
      const [sampleResult] = await connection.query(
        'SELECT id, title, JSON_PRETTY(content) as formatted_content FROM articles WHERE content IS NOT NULL LIMIT 1'
      );
      
      if (sampleResult.length > 0) {
        console.log('📄 示例文章的TipTap JSON结构:');
        console.log(`标题: ${sampleResult[0].title}`);
        console.log('内容预览:', sampleResult[0].formatted_content.substring(0, 500) + '...');
      }
    }

  } catch (error) {
    console.error('❌ 迁移过程中发生错误:', error);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔗 数据库连接关闭.');
    }
  }
}

// 执行迁移
console.log('🚀 开始数据迁移...');
main().then(() => {
  console.log('🎉 数据迁移完成！');
  process.exit(0);
}).catch(error => {
  console.error('💥 迁移失败:', error);
  process.exit(1);
});