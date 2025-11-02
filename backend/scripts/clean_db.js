const { sequelize } = require('../config/db');

async function cleanDatabase() {
  try {
    console.log('🔄 开始清理数据库...');
    
    await sequelize.authenticate();
    console.log('✅ 数据库连接成功');

    // 禁用外键检查
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;');
    console.log('✅ 已禁用外键检查');

    // 删除所有表
    const tables = [
      'options', 
      'questions', 
      'paragraphs', 
      'review_cards',
      'annotations',
      'article_categories',
      'articles', 
      'categories',
      'users'
    ];

    for (const table of tables) {
      try {
        await sequelize.query(`DROP TABLE IF EXISTS \`${table}\`;`);
        console.log(`✅ 已删除表: ${table}`);
      } catch (error) {
        console.log(`⚠️  跳过表 ${table}: ${error.message}`);
      }
    }

    // 重新启用外键检查
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;');
    console.log('✅ 已重新启用外键检查');

    console.log('🎉 数据库清理完成！');

  } catch (error) {
    console.error('❌ 清理失败:', error);
  } finally {
    await sequelize.close();
  }
}

cleanDatabase();

