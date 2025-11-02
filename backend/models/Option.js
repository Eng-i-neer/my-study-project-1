const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Option = sequelize.define('Option', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  questionId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '关联questions表',
    field: 'question_id'
  },
  optionLetter: {
    type: DataTypes.CHAR(1),
    allowNull: false,
    comment: '选项字母A/B/C/D',
    field: 'option_letter'
  },
  optionText: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: '选项内容',
    field: 'option_text'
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
  tableName: 'options',
  timestamps: false,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      fields: ['question_id']
    }
  ]
});

module.exports = Option;