const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Paragraph = sequelize.define('Paragraph', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  articleId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '关联articles表',
    field: 'article_id'
  },
  paragraphIndex: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '段落序号，从1开始',
    field: 'paragraph_index'
  },
  englishParagraph: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '英文段落内容',
    field: 'english_paragraph'
  },
  chineseParagraph: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '中文段落翻译',
    field: 'chinese_paragraph'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'paragraphs',
  timestamps: false,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      fields: ['article_id']
    },
    {
      unique: true,
      fields: ['article_id', 'paragraph_index']
    }
  ]
});

module.exports = Paragraph;