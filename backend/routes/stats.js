const express = require('express');
const router = express.Router();
const { getOverview } = require('../controllers/statsController');
const { authenticateToken } = require('./auth');

router.get('/overview', authenticateToken, getOverview);

module.exports = router;


