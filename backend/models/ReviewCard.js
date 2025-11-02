const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const ReviewCard = sequelize.define('ReviewCard', {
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
  annotationId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '关联annotations表',
    field: 'annotation_id'
  },
  articleId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '关联articles表',
    field: 'article_id'
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: '卡片内容（划线的句子）'
  },
  context: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '上下文（上文2句+原句+下文2句）'
  },
  answer: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '答案（中文翻译，长度可超过255）'
  },
  
  // FSRS 算法相关字段
  due: {
    type: DataTypes.DATE,
    allowNull: false,
    comment: '下次复习时间'
  },
  stability: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    comment: '记忆稳定性'
  },
  difficulty: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    comment: '卡片难度'
  },
  elapsedDays: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '距离上次复习的天数',
    field: 'elapsed_days'
  },
  scheduledDays: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '计划间隔天数',
    field: 'scheduled_days'
  },
  reps: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '复习次数'
  },
  lapses: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '忘记次数'
  },
  state: {
    type: DataTypes.TINYINT,
    defaultValue: 0,
    comment: '卡片状态：0=New, 1=Learning, 2=Review, 3=Relearning'
  },
  lastReview: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '上次复习时间',
    field: 'last_review'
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
  tableName: 'review_cards',
  timestamps: false,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      fields: ['user_id']
    },
    {
      fields: ['due']
    },
    {
      fields: ['state']
    },
    {
      fields: ['user_id', 'due']
    }
  ]
});

module.exports = ReviewCard;