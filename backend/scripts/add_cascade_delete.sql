-- 为 review_cards 表添加外键级联约束
-- 当删除 annotation 时，自动删除关联的 review_cards

-- 首先检查外键是否已存在，如果存在则删除后重新添加
SET @constraint_exists = (
    SELECT COUNT(*)
    FROM information_schema.REFERENTIAL_CONSTRAINTS 
    WHERE CONSTRAINT_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'review_cards'
    AND CONSTRAINT_NAME = 'fk_review_cards_annotation'
);

SET @sql = IF(
    @constraint_exists > 0,
    'ALTER TABLE `review_cards` DROP FOREIGN KEY `fk_review_cards_annotation`',
    'SELECT "外键约束不存在，无需删除" as message'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 添加新的级联删除外键约束
ALTER TABLE `review_cards`
  ADD CONSTRAINT `fk_review_cards_annotation`
  FOREIGN KEY (`annotation_id`) REFERENCES `annotations`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

-- 验证外键约束是否创建成功
SELECT 
    CONSTRAINT_NAME,
    DELETE_RULE,
    UPDATE_RULE
FROM information_schema.REFERENTIAL_CONSTRAINTS 
WHERE CONSTRAINT_SCHEMA = DATABASE() 
  AND TABLE_NAME = 'review_cards'
  AND CONSTRAINT_NAME = 'fk_review_cards_annotation';
