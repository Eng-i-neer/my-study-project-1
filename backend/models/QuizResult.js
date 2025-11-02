const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const QuizResult = sequelize.define('QuizResult', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'user_id'
  },
  articleId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'article_id'
  },
  correctCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'correct_count'
  },
  totalQuestions: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'total_questions'
  },
  scorePercentage: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'score_percentage'
  },
  timeSpentSeconds: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 0,
    field: 'time_spent_seconds'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'quiz_results',
  timestamps: false,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    { fields: ['user_id'] },
    { fields: ['article_id'] },
    { fields: ['created_at'] }
  ]
});

module.exports = QuizResult;


