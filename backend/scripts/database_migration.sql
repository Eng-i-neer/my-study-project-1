-- TipTap 重构数据库迁移脚本
-- 执行前请确保已经备份数据库！

-- 1. 为 articles 表添加 content 字段，用于存储 TipTap 的 JSON 数据
ALTER TABLE `articles`
ADD COLUMN `content` JSON COMMENT 'TipTap生成的完整文章内容(JSON格式)' AFTER `year`;

-- 2. 创建全新的 annotations 表，用于存储划线标注信息
CREATE TABLE `annotations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `article_id` INT NOT NULL COMMENT '关联articles表',
  `from_pos` INT NOT NULL COMMENT '标注起始位置索引',
  `to_pos` INT NOT NULL COMMENT '标注结束位置索引',
  `type` VARCHAR(50) NOT NULL COMMENT '标注类型，如 highlight',
  `metadata` JSON COMMENT '额外信息，如颜色、评论内容、标注者ID等',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 创建索引以提高查询性能
CREATE INDEX `idx_annotations_article_id` ON `annotations`(`article_id`);
CREATE INDEX `idx_annotations_type` ON `annotations`(`type`);