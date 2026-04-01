/**
 * 认证中间件
 * 从请求头中提取 userId
 * MVP 阶段简化处理，生产环境应验证 token
 */
function authMiddleware(req, res, next) {
  const userId = req.headers['x-user-id'];

  if (!userId) {
    return res.status(401).json({ error: '请先登录' });
  }

  req.userId = parseInt(userId, 10);
  if (isNaN(req.userId)) {
    return res.status(401).json({ error: '无效的用户 ID' });
  }

  next();
}

module.exports = { authMiddleware };
