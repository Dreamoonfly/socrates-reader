const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const bookRoutes = require('./routes/books');
const chatRoutes = require('./routes/chat');
const { authMiddleware } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 静态文件服务（上传的文件）
app.use('/uploads', express.static(path.join(__dirname, '..', 'data', 'uploads')));

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 公开路由（不需要登录）
app.use('/api/auth', authRoutes);

// 需要登录的路由
app.use('/api/books', authMiddleware, bookRoutes);
app.use('/api/chat', authMiddleware, chatRoutes);

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: '文件大小不能超过 50MB' });
  }
  res.status(500).json({ error: '服务器内部错误' });
});

app.listen(PORT, () => {
  console.log(`\n🏛️  苏格拉底读书服务启动`);
  console.log(`📡 地址: http://localhost:${PORT}`);
  console.log(`📖 API: http://localhost:${PORT}/api`);
  console.log(`❤️  健康检查: http://localhost:${PORT}/api/health\n`);
});
