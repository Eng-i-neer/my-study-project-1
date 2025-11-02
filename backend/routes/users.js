const express = require('express');
const router = express.Router();
const { saveTestResult, getTestHistory } = require('../controllers/userController');
const { authenticateToken } = require('./auth');

// 当前用户的测验结果（鉴权）
router.post('/me/test-results', authenticateToken, saveTestResult);
router.get('/me/test-results', authenticateToken, getTestHistory);

module.exports = router;


