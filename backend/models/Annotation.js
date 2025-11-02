const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Annotation = sequelize.define('Annotation', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '关联users表',
    field: 'user_id'
  },
  articleId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '关联articles表',
    field: 'article_id'
  },
  fromPos: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '标注起始位置索引',
    field: 'from_pos'
  },
  toPos: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '标注结束位置索引',
    field: 'to_pos'
  },
  type: {
    type: DataTypes.STRING(50),
    allowNull: false,
    comment: '标注类型，如 highlight'
  },
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '额外信息，如颜色、评论内容、标注者ID等'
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
  tableName: 'annotations',
  timestamps: false,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      fields: ['user_id']
    },
    {
      fields: ['article_id']
    },
    {
      fields: ['type']
    },
    {
      fields: ['article_id', 'user_id', 'from_pos', 'to_pos']
    }
  ]
});

module.exports = Annotation;