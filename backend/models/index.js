const User = require('./User');
const Category = require('./Category');
const Article = require('./Article');
const Paragraph = require('./Paragraph');
const Question = require('./Question');
const Option = require('./Option');
const Annotation = require('./Annotation');
const ReviewCard = require('./ReviewCard');
const ReviewLog = require('./ReviewLog');
const QuizResult = require('./QuizResult');

// 定义模型关联关系
// Category 自关联 (层级结构)
Category.hasMany(Category, {
  foreignKey: 'parentId',
  as: 'children'
});
Category.belongsTo(Category, {
  foreignKey: 'parentId',
  as: 'parent'
});

// Category -> Article (一对多)
Category.hasMany(Article, {
  foreignKey: 'categoryId',
  as: 'articles'
});
Article.belongsTo(Category, {
  foreignKey: 'categoryId',
  as: 'category'
});

// Article -> Paragraph (一对多)
Article.hasMany(Paragraph, {
  foreignKey: 'articleId',
  as: 'paragraphs'
});
Paragraph.belongsTo(Article, {
  foreignKey: 'articleId',
  as: 'article'
});

// Article -> Question (一对多)
Article.hasMany(Question, {
  foreignKey: 'articleId',
  as: 'questions'
});
Question.belongsTo(Article, {
  foreignKey: 'articleId',
  as: 'article'
});

// Question -> Option (一对多)
Question.hasMany(Option, {
  foreignKey: 'questionId',
  as: 'options'
});
Option.belongsTo(Question, {
  foreignKey: 'questionId',
  as: 'question'
});

// User -> Annotation (一对多)
User.hasMany(Annotation, {
  foreignKey: 'userId',
  as: 'annotations'
});
Annotation.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

// Article -> Annotation (一对多)
Article.hasMany(Annotation, {
  foreignKey: 'articleId',
  as: 'annotations'
});
Annotation.belongsTo(Article, {
  foreignKey: 'articleId',
  as: 'article'
});

// User -> ReviewCard (一对多)
User.hasMany(ReviewCard, {
  foreignKey: 'userId',
  as: 'reviewCards'
});
ReviewCard.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

// Annotation -> ReviewCard (一对一)
Annotation.hasOne(ReviewCard, {
  foreignKey: 'annotationId',
  as: 'reviewCard'
});
ReviewCard.belongsTo(Annotation, {
  foreignKey: 'annotationId',
  as: 'annotation'
});

// Article -> ReviewCard (一对多)
Article.hasMany(ReviewCard, {
  foreignKey: 'articleId',
  as: 'reviewCards'
});
ReviewCard.belongsTo(Article, {
  foreignKey: 'articleId',
  as: 'article'
});

// ReviewCard -> ReviewLog (一对多)
ReviewCard.hasMany(ReviewLog, {
  foreignKey: 'cardId',
  as: 'reviewLogs'
});
ReviewLog.belongsTo(ReviewCard, {
  foreignKey: 'cardId',
  as: 'reviewCard'
});

// User -> ReviewLog (一对多)
User.hasMany(ReviewLog, {
  foreignKey: 'userId',
  as: 'reviewLogs'
});
ReviewLog.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

// User -> QuizResult (一对多)
User.hasMany(QuizResult, {
  foreignKey: 'userId',
  as: 'quizResults'
});
QuizResult.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

// Article -> QuizResult (一对多)
Article.hasMany(QuizResult, {
  foreignKey: 'articleId',
  as: 'quizResults'
});
QuizResult.belongsTo(Article, {
  foreignKey: 'articleId',
  as: 'article'
});

module.exports = {
  User,
  Category,
  Article,
  Paragraph,
  Question,
  Option,
  Annotation,
  ReviewCard,
  ReviewLog,
  QuizResult
};