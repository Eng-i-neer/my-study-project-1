const express = require('express');
const router = express.Router();
const llmController = require('../controllers/llmController');

// POST /api/llm/explain - 获取单词/短语解释（流式）
router.post('/explain', llmController.getExplanation);

// POST /api/llm/explain_once - 获取单词/短语解释（非流式，适用于移动端）
router.post('/explain_once', llmController.getExplanationOnce);

module.exports = router;