const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Article = sequelize.define('Article', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  title: {
    type: DataTypes.STRING(255),
    allowNull: false,
    comment: '文章标题'
  },
  categoryId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '关联categories表',
    field: 'category_id'
  },

  textNo: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'Text序号(1-4)',
    field: 'text_no'
  },
  content: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: 'TipTap生成的完整文章内容(JSON格式)'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  },
  updatedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'updated_at'
  }
}, {
  tableName: 'articles',
  timestamps: false,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      fields: ['category_id']
    }
  ]
});

module.exports = Article;