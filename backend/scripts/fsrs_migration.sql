-- FSRS 间隔重复系统相关表

-- 1. review_cards 表 - 存储 FSRS 卡片数据
CREATE TABLE `review_cards` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '关联users表',
  `annotation_id` INT NOT NULL COMMENT '关联annotations表',
  `article_id` INT NOT NULL COMMENT '关联articles表',
  `content` TEXT NOT NULL COMMENT '卡片内容（划线的句子）',
  `context` TEXT COMMENT '上下文（上文2句+原句+下文2句）',
  `answer` TEXT COMMENT '答案（中文翻译，长度可超过255）',
  
  -- FSRS 算法相关字段
  `due` DATETIME NOT NULL COMMENT '下次复习时间',
  `stability` FLOAT DEFAULT 0 COMMENT '记忆稳定性',
  `difficulty` FLOAT DEFAULT 0 COMMENT '卡片难度',
  `elapsed_days` INT DEFAULT 0 COMMENT '距离上次复习的天数',
  `scheduled_days` INT DEFAULT 0 COMMENT '计划间隔天数',
  `reps` INT DEFAULT 0 COMMENT '复习次数',
  `lapses` INT DEFAULT 0 COMMENT '忘记次数',
  `state` TINYINT DEFAULT 0 COMMENT '卡片状态：0=New, 1=Learning, 2=Review, 3=Relearning',
  `last_review` DATETIME COMMENT '上次复习时间',
  
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  -- 外键约束，级联删除
  CONSTRAINT `fk_review_cards_user` 
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) 
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_review_cards_annotation` 
    FOREIGN KEY (`annotation_id`) REFERENCES `annotations`(`id`) 
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_review_cards_article` 
    FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) 
    ON DELETE CASCADE ON UPDATE CASCADE,
  
  -- 索引
  INDEX `idx_review_cards_user_id` (`user_id`),
  INDEX `idx_review_cards_due` (`due`),
  INDEX `idx_review_cards_state` (`state`),
  INDEX `idx_review_cards_user_due` (`user_id`, `due`),
  UNIQUE KEY `idx_user_annotation` (`user_id`, `annotation_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. review_logs 表 - 存储复习历史记录
CREATE TABLE `review_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `card_id` INT NOT NULL COMMENT '关联review_cards表',
  `user_id` INT NOT NULL COMMENT '关联users表',
  `rating` TINYINT NOT NULL COMMENT '评级：1=Again, 2=Hard, 3=Good, 4=Easy',
  `state` TINYINT NOT NULL COMMENT '复习时的卡片状态',
  `due` DATETIME NOT NULL COMMENT '复习时的due时间',
  `stability` FLOAT NOT NULL COMMENT '复习时的稳定性',
  `difficulty` FLOAT NOT NULL COMMENT '复习时的难度',
  `elapsed_days` INT NOT NULL COMMENT '间隔天数',
  `last_elapsed_days` INT DEFAULT 0 COMMENT '上次间隔天数',
  `scheduled_days` INT NOT NULL COMMENT '计划间隔天数',
  `review_time` DATETIME NOT NULL COMMENT '复习时间',
  `time_spent_ms` INT DEFAULT 0 COMMENT '花费时间（毫秒）',
  
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- 外键约束，级联删除
  CONSTRAINT `fk_review_logs_card` 
    FOREIGN KEY (`card_id`) REFERENCES `review_cards`(`id`) 
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_review_logs_user` 
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) 
    ON DELETE CASCADE ON UPDATE CASCADE,
  
  -- 索引
  INDEX `idx_review_logs_card_id` (`card_id`),
  INDEX `idx_review_logs_user_id` (`user_id`),
  INDEX `idx_review_logs_review_time` (`review_time`),
  INDEX `idx_review_logs_user_time` (`user_id`, `review_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;