const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');
require('dotenv').config();

const { sequelize, testConnection } = require('./config/db');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件配置
// 解析CORS允许的域名（支持多个域名，逗号分隔）
const corsOrigins = process.env.CORS_ORIGIN 
  ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim())
  : [
      'http://localhost:5173', // Web前端 (Vite)
      'http://localhost:5174', // uni-app H5开发服务器
      'http://127.0.0.1:5173', // 本地IP访问
      'http://127.0.0.1:5174'  // 本地IP访问
    ];

// CORS配置
app.use(cors({
  origin: (origin, callback) => {
    // 允许没有origin的请求（如移动应用或Postman）
    if (!origin) return callback(null, true);
    
    // 检查是否在允许列表中
    if (corsOrigins.includes(origin)) {
      return callback(null, true);
    } else {
      const msg = `请求来源 ${origin} 不在CORS允许列表中`;
      console.warn('⚠️ CORS警告:', msg);
      return callback(new Error(msg), false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie', 'X-Requested-With'],
  exposedHeaders: ['Set-Cookie'],
  optionsSuccessStatus: 200 // 兼容老版本浏览器
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// 请求日志中间件
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// 用户协议页面路由
app.get('/api/user-agreement', (req, res) => {
  res.sendFile(path.join(__dirname, 'user-agreement.html'));
});

// API路由
app.use('/api', routes);

// 根路径
app.get('/', (req, res) => {
  res.json({
    message: '考研英语阅读理解平台 - 后端服务',
    status: 'running',
    version: '1.0.0',
    endpoints: {
      api: '/api',
      health: '/health',
    }
  });
});

// 健康检查
app.get('/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    res.json({
      status: 'healthy',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      database: 'disconnected',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// 全局错误处理中间件
app.use((err, req, res, next) => {
  console.error('全局错误:', err);
  
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      success: false,
      message: '数据验证失败',
      errors: err.errors.map(e => ({
        field: e.path,
        message: e.message
      }))
    });
  }

  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      success: false,
      message: '数据重复冲突',
      field: err.errors[0]?.path
    });
  }

  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'development' ? err.message : '服务器内部错误'
  });
});

// 404处理
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: '请求的资源未找到',
    path: req.originalUrl
  });
});

// 启动服务器
const startServer = async () => {
  try {
    // 测试数据库连接
    const dbConnected = await testConnection();
    if (!dbConnected) {
      console.error('❌ 数据库连接失败，服务器启动中止');
      process.exit(1);
    }

    // 同步数据库模型（仅在开发环境）
    if (process.env.NODE_ENV === 'development') {
      console.log('🔄 同步数据库模型中...');
      await sequelize.sync({ alter: false }); // 不自动修改表结构
      console.log('✅ 数据库模型同步完成');
    }

    // 启动HTTP服务器
    const server = app.listen(PORT, () => {
      console.log(`🚀 服务器运行在 http://localhost:${PORT}`);
      console.log(`📖 API文档地址: http://localhost:${PORT}/api`);
      console.log(`🏥 健康检查: http://localhost:${PORT}/health`);
    });

    // 启动WebSocket服务器
    const { Server: WSServer } = require('ws');
    const attachExplainWSS = require('./ws/explainWS');
    
    // WebSocket 路径：/ws/llm/explain
    const wss = new WSServer({ server, path: '/ws/llm/explain' });
    attachExplainWSS(wss);
    console.log('🔌 WebSocket server ready at path /ws/llm/explain');

    // 优雅关闭
    const gracefulShutdown = () => {
      console.log('\n🛑 收到关闭信号，正在优雅关闭服务器...');
      server.close(async () => {
        console.log('📦 HTTP服务器已关闭');
        try {
          await sequelize.close();
          console.log('🔌 数据库连接已关闭');
        } catch (error) {
          console.error('❌ 关闭数据库连接时出错:', error);
        }
        console.log('✅ 服务器已完全关闭');
        process.exit(0);
      });
    };

    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

  } catch (error) {
    console.error('❌ 服务器启动失败:', error);
    process.exit(1);
  }
};

// 启动应用
startServer();