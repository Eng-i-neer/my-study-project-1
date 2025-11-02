const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Question = sequelize.define('Question', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  questionIdStr: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true,
    comment: '原始JSON中的问题id',
    field: 'question_id_str'
  },
  articleId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '关联articles表',
    field: 'article_id'
  },
  questionText: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: '问题内容',
    field: 'question_text'
  },
  correctAnswer: {
    type: DataTypes.CHAR(1),
    allowNull: true,
    comment: '正确答案选项字母',
    field: 'correct_answer'
  },
  explanation: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '答案解析'
  },
  questionType: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '题目类型',
    field: 'question_type'
  },
  distractorAnalysis: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: 'JSON格式存储的干扰项分析',
    field: 'distractor_analysis'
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
  tableName: 'questions',
  timestamps: false,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      fields: ['article_id']
    }
  ]
});

module.exports = Question;