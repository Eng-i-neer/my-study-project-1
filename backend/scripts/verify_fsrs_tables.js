const mysql = require('mysql2/promise');
require('dotenv').config();

async function verifyFSRSTables() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  try {
    console.log('连接数据库成功\n');
    
    // 验证表是否存在
    const [tables] = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN ('review_cards', 'review_logs')
    `, [process.env.DB_NAME]);
    
    console.log('📊 现有FSRS表:');
    tables.forEach(table => {
      console.log(`  ✅ ${table.TABLE_NAME}`);
    });
    
    if (tables.length === 0) {
      console.log('  ❌ 没有找到FSRS相关表');
      return;
    }
    
    // 验证外键约束
    const [foreignKeys] = await connection.execute(`
      SELECT 
        k.TABLE_NAME as table_name,
        k.COLUMN_NAME as column_name,
        k.CONSTRAINT_NAME as constraint_name,
        k.REFERENCED_TABLE_NAME as referenced_table,
        k.REFERENCED_COLUMN_NAME as referenced_column,
        r.DELETE_RULE as delete_rule,
        r.UPDATE_RULE as update_rule
      FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE k
      JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS r 
        ON k.CONSTRAINT_NAME = r.CONSTRAINT_NAME 
      WHERE k.TABLE_SCHEMA = ? 
        AND k.TABLE_NAME IN ('review_cards', 'review_logs')
        AND k.REFERENCED_TABLE_NAME IS NOT NULL
    `, [process.env.DB_NAME]);
    
    console.log('\n🔗 外键约束:');
    if (foreignKeys.length === 0) {
      console.log('  ❌ 没有找到外键约束');
    } else {
      foreignKeys.forEach(fk => {
        console.log(`  ✅ ${fk.table_name}.${fk.column_name} -> ${fk.referenced_table}.${fk.referenced_column}`);
        console.log(`     删除规则: ${fk.delete_rule}, 更新规则: ${fk.update_rule}`);
      });
    }
    
    // 测试CASCADE删除功能是否可用
    console.log('\n🧪 测试CASCADE删除功能:');
    console.log('   (这只是验证约束存在，不会实际删除数据)');
    
    if (foreignKeys.some(fk => fk.delete_rule === 'CASCADE')) {
      console.log('  ✅ CASCADE删除约束已正确设置');
    } else {
      console.log('  ❌ CASCADE删除约束未正确设置');
    }
    
  } catch (error) {
    console.error('❌ 验证失败:', error.message);
  } finally {
    await connection.end();
    console.log('\n数据库连接已关闭');
  }
}

verifyFSRSTables().catch(console.error);