const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function recreateFSRSTables() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  try {
    console.log('连接数据库成功');
    
    // 1. 删除现有表（注意删除顺序，先删除有外键依赖的表）
    console.log('正在删除现有的FSRS相关表...');
    
    try {
      await connection.execute('DROP TABLE IF EXISTS `review_logs`');
      console.log('✅ 删除 review_logs 表成功');
    } catch (error) {
      console.log('⚠️  review_logs 表不存在或删除失败:', error.message);
    }
    
    try {
      await connection.execute('DROP TABLE IF EXISTS `review_cards`');
      console.log('✅ 删除 review_cards 表成功');
    } catch (error) {
      console.log('⚠️  review_cards 表不存在或删除失败:', error.message);
    }
    
    // 2. 读取并执行创建表的SQL
    console.log('正在重新创建FSRS表...');
    
    const sqlFilePath = path.join(__dirname, 'fsrs_migration.sql');
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');
    
    // 分割SQL语句并逐个执行
    const sqlStatements = sqlContent
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt && !stmt.startsWith('--') && stmt !== '');
    
    for (const statement of sqlStatements) {
      if (statement.toUpperCase().includes('CREATE TABLE')) {
        const tableName = statement.match(/CREATE TABLE\s+`?(\w+)`?/i)?.[1];
        console.log(`创建表: ${tableName}`);
        try {
          await connection.execute(statement);
          console.log(`✅ 表 ${tableName} 创建成功`);
        } catch (error) {
          console.error(`❌ 创建表 ${tableName} 失败:`, error.message);
          throw error;
        }
      } else if (statement.trim()) {
        await connection.execute(statement);
      }
    }
    
    // 3. 验证表创建成功
    console.log('\n验证表结构...');
    
    const [reviewCardsResult] = await connection.execute(`
      SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'review_cards'
      ORDER BY ORDINAL_POSITION
    `, [process.env.DB_NAME]);
    
    const [reviewLogsResult] = await connection.execute(`
      SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'review_logs'
      ORDER BY ORDINAL_POSITION
    `, [process.env.DB_NAME]);
    
    console.log('\n📋 review_cards 表结构:');
    reviewCardsResult.forEach(col => {
      console.log(`  - ${col.COLUMN_NAME}: ${col.DATA_TYPE} ${col.IS_NULLABLE === 'NO' ? 'NOT NULL' : 'NULL'} ${col.EXTRA || ''}`);
    });
    
    console.log('\n📋 review_logs 表结构:');
    reviewLogsResult.forEach(col => {
      console.log(`  - ${col.COLUMN_NAME}: ${col.DATA_TYPE} ${col.IS_NULLABLE === 'NO' ? 'NOT NULL' : 'NULL'} ${col.EXTRA || ''}`);
    });
    
    // 4. 验证外键约束
    console.log('\n验证外键约束...');
    const [foreignKeys] = await connection.execute(`
      SELECT 
        k.TABLE_NAME,
        k.COLUMN_NAME,
        k.CONSTRAINT_NAME,
        k.REFERENCED_TABLE_NAME,
        k.REFERENCED_COLUMN_NAME,
        r.DELETE_RULE,
        r.UPDATE_RULE
      FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE k
      JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS r 
        ON k.CONSTRAINT_NAME = r.CONSTRAINT_NAME 
        AND k.TABLE_SCHEMA = r.CONSTRAINT_SCHEMA
      WHERE k.TABLE_SCHEMA = ? 
        AND k.TABLE_NAME IN ('review_cards', 'review_logs')
        AND k.REFERENCED_TABLE_NAME IS NOT NULL
    `, [process.env.DB_NAME]);
    
    console.log('\n🔗 外键约束:');
    foreignKeys.forEach(fk => {
      console.log(`  - ${fk.TABLE_NAME}.${fk.COLUMN_NAME} -> ${fk.REFERENCED_TABLE_NAME}.${fk.REFERENCED_COLUMN_NAME}`);
      console.log(`    删除规则: ${fk.DELETE_RULE}, 更新规则: ${fk.UPDATE_RULE}`);
    });
    
    console.log('\n🎉 FSRS表重建完成！');
    
  } catch (error) {
    console.error('❌ 重建FSRS表失败:', error.message);
    process.exit(1);
  } finally {
    await connection.end();
    console.log('数据库连接已关闭');
  }
}

// 运行重建
if (require.main === module) {
  recreateFSRSTables().catch(console.error);
}

module.exports = recreateFSRSTables;