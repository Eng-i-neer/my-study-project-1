const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const ReviewLog = sequelize.define('ReviewLog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  cardId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '关联review_cards表',
    field: 'card_id'
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '关联users表',
    field: 'user_id'
  },
  rating: {
    type: DataTypes.TINYINT,
    allowNull: false,
    comment: '评级：1=Again, 2=Hard, 3=Good, 4=Easy'
  },
  state: {
    type: DataTypes.TINYINT,
    allowNull: false,
    comment: '复习时的卡片状态'
  },
  due: {
    type: DataTypes.DATE,
    allowNull: false,
    comment: '复习时的due时间'
  },
  stability: {
    type: DataTypes.FLOAT,
    allowNull: false,
    comment: '复习时的稳定性'
  },
  difficulty: {
    type: DataTypes.FLOAT,
    allowNull: false,
    comment: '复习时的难度'
  },
  elapsedDays: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '间隔天数',
    field: 'elapsed_days'
  },
  lastElapsedDays: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '上次间隔天数',
    field: 'last_elapsed_days'
  },
  scheduledDays: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '计划间隔天数',
    field: 'scheduled_days'
  },
  reviewTime: {
    type: DataTypes.DATE,
    allowNull: false,
    comment: '复习时间',
    field: 'review_time'
  },
  timeSpentMs: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '复习用时（毫秒）',
    field: 'time_spent_ms'
  },
  
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'review_logs',
  timestamps: false,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      fields: ['card_id']
    },
    {
      fields: ['user_id']
    },
    {
      fields: ['review_time']
    },
    {
      fields: ['rating']
    }
  ]
});

module.exports = ReviewLog;