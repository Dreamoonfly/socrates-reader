const express = require('express');
const router = express.Router();
const db = require('../db');

/**
 * POST /api/auth/login
 * 微信小程序登录，用 code 换 openid
 * body: { code }
 */
router.post('/login', async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ error: '缺少 code 参数' });
    }

    // MVP 阶段：直接用 code 作为 openid 的占位
    // 生产环境需要用 code 调用微信接口换取 openid
    const openid = `wx_${code}`;

    // 查找或创建用户
    let user = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid);
    if (!user) {
      const result = db.prepare('INSERT INTO users (openid) VALUES (?)').run(openid);
      user = { id: result.lastInsertRowid, openid, nickname: '', created_at: new Date().toISOString() };
      console.log(`👤 新用户注册: ${user.id} (${openid})`);
    }

    res.json({
      success: true,
      userId: user.id,
      openid: user.openid,
    });
  } catch (err) {
    console.error('登录失败:', err);
    res.status(500).json({ error: '登录失败' });
  }
});

module.exports = router;
