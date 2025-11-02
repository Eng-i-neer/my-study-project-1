const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const router = express.Router();

// JWT密钥（在生产环境中应该使用环境变量）
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// 登录路由
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // 验证输入
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: '用户名和密码不能为空'
      });
    }

    // 查找用户
    const user = await User.findOne({
      where: { username: username.trim() }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
    }

    // 验证密码
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
    }

    // 生成JWT token
    const token = jwt.sign(
      { 
        userId: user.id, 
        username: user.username 
      },
      JWT_SECRET,
      { expiresIn: '7d' } // 7天过期
    );

    // 设置HTTP-only cookie
    res.cookie('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7天
    });

    // 返回用户信息（不包含密码）
    res.json({
      success: true,
      message: '登录成功',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        createdAt: user.createdAt
      },
      token // 也返回token供前端使用
    });

  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

// 登出路由
router.post('/logout', (req, res) => {
  res.clearCookie('auth_token');
  res.json({
    success: true,
    message: '登出成功'
  });
});

// 验证token路由
router.get('/verify', authenticateToken, (req, res) => {
  res.json({
    success: true,
    user: req.user
  });
});

// 获取当前用户信息
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.userId, {
      attributes: ['id', 'username', 'email', 'createdAt']
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户不存在'
      });
    }

    res.json({
      success: true,
      user
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

// JWT验证中间件
function authenticateToken(req, res, next) {
  // 从cookie或Authorization头获取token
  const token = req.cookies.auth_token || 
                (req.headers.authorization && req.headers.authorization.split(' ')[1]);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: '访问令牌缺失'
    });
  }

  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: '访问令牌无效'
      });
    }

    // 验证用户是否仍然存在
    try {
      const user = await User.findByPk(decoded.userId);
      if (!user) {
        return res.status(403).json({
          success: false,
          message: '用户不存在'
        });
      }

      req.user = decoded;
      next();
    } catch (error) {
      console.error('验证用户存在性错误:', error);
      res.status(500).json({
        success: false,
        message: '服务器内部错误'
      });
    }
  });
}

// 华为一键登录（OAuth）
// 接收前端从 uni.login/uni.getUserInfo 获取的 openId/unionId + 用户资料，完成 upsert 并签发 token
router.post('/oauth/huawei', async (req, res) => {
  try {
    const {
      openId,
      unionId,
      email,
      displayName,
      nickName,
      name,
      avatarUri,
      avatarUrl
    } = req.body || {};

    const externalId = unionId || openId;
    if (!externalId) {
      return res.status(400).json({
        success: false,
        message: '缺少 openId/unionId'
      });
    }

    const crypto = require('crypto');

    // 用 externalId 生成稳定短哈希，构造不超过 50 字符的唯一用户名
    const suffix = crypto.createHash('sha1').update(String(externalId)).digest('hex').slice(0, 24);
    const baseDisplay = (displayName || nickName || name || '').trim();
    const candidate = baseDisplay ? `${baseDisplay}_huawei_${suffix}` : `huawei_${suffix}`;
    const username = candidate.slice(0, 50);

    // 先按 username 查，再按 email（避免重复）
    let user = await User.findOne({ where: { username } });
    if (!user && email) {
      user = await User.findOne({ where: { email } });
    }

    if (!user) {
      // 生成强随机密码并哈希，满足 password_hash 非空约束（用户不能用密码登录）
      const randomPass = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomPass, 10);

      user = await User.create({
        username,
        email: email || null,
        passwordHash
      });
    } else if (!user.email && email) {
      // 回填 email（仅在原先为空时）
      await user.update({ email });
    }

    // 签发与 /login 相同策略的 JWT
    const token = jwt.sign(
      { userId: user.id, username: user.username },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // 设 HTTP-only Cookie（同 /login）
    res.cookie('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.json({
      success: true,
      message: '华为登录成功',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        createdAt: user.createdAt
      },
      token
    });
  } catch (e) {
    console.error('华为OAuth错误:', e);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 导出中间件供其他路由使用
router.authenticateToken = authenticateToken;

module.exports = router;