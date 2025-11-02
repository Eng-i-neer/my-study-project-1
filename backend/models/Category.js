const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Category = sequelize.define('Category', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  parentId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '父分类ID，NULL表示根分类',
    field: 'parent_id'
  },
  name: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    comment: '分类标识符，如pg_eng1'
  },
  slug: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '分类标识符'
  },
  sortOrder: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '排序顺序',
    field: 'sort_order'
  },
  description: {
    type: DataTypes.STRING(255),
    allowNull: true,
    comment: '分类描述，如考研英语一'
  },
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: '扩展元数据'
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'categories',
  timestamps: false,
  charset: 'utf8mb4',
  collate: 'utf8mb4_unicode_ci',
  indexes: [
    {
      fields: ['parent_id']
    },
    {
      fields: ['sort_order']
    }
  ]
});

module.exports = Category;