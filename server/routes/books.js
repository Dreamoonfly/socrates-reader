const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const { processBookUpload } = require('../services/summarizer');
const { extractTitle } = require('../services/parser');

// 文件上传配置
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'data', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.txt', '.pdf', '.epub'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 TXT、PDF、EPUB 格式'));
    }
  },
});

/**
 * POST /api/books/upload
 * 上传书籍
 */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '请上传文件' });
    }

    const userId = req.userId; // 从 middleware 获取
    const title = req.body.title || extractTitle(req.file.originalname);
    const author = req.body.author || '';

    // 插入书籍记录（摘要待生成）
    const result = db.prepare(
      'INSERT INTO books (user_id, title, author, file_path) VALUES (?, ?, ?, ?)'
    ).run(userId, title, author, req.file.path);

    const bookId = result.lastInsertRowid;
    console.log(`📖 书籍上传成功: ${title} (ID: ${bookId})`);

    // 先返回成功，异步处理文件解析和摘要生成
    res.json({
      success: true,
      bookId,
      title,
      message: '上传成功，正在解析书籍...',
    });

    // 异步处理：解析文件 + 生成摘要
    try {
      const { contentPath, summary, contentLength } = await processBookUpload(
        bookId, req.file.path, title
      );

      db.prepare(
        'UPDATE books SET content_path = ?, summary = ? WHERE id = ?'
      ).run(contentPath, summary, bookId);

      console.log(`✅ 书籍 ${bookId} 处理完成 (${contentLength} 字)`);
    } catch (err) {
      console.error(`❌ 书籍 ${bookId} 处理失败:`, err.message);
      db.prepare('UPDATE books SET summary = ? WHERE id = ?').run(
        JSON.stringify({ error: '摘要生成失败', message: err.message }),
        bookId
      );
    }
  } catch (err) {
    console.error('上传失败:', err);
    res.status(500).json({ error: '上传失败: ' + err.message });
  }
});

/**
 * GET /api/books
 * 获取用户的书籍列表
 */
router.get('/', (req, res) => {
  try {
    const userId = req.userId;
    const books = db.prepare(`
      SELECT b.*, 
        COALESCE(ubr.rounds_used, 0) as rounds_used,
        COALESCE(ubr.is_unlocked, FALSE) as is_unlocked
      FROM books b
      LEFT JOIN user_book_rounds ubr ON b.id = ubr.book_id AND ubr.user_id = ?
      WHERE b.user_id = ?
      ORDER BY b.created_at DESC
    `).all(userId, userId);

    res.json({ success: true, books });
  } catch (err) {
    console.error('获取书籍列表失败:', err);
    res.status(500).json({ error: '获取书籍列表失败' });
  }
});

/**
 * GET /api/books/:id
 * 获取书籍详情
 */
router.get('/:id', (req, res) => {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!book) {
      return res.status(404).json({ error: '书籍不存在' });
    }

    const roundInfo = db.prepare(
      'SELECT * FROM user_book_rounds WHERE user_id = ? AND book_id = ?'
    ).get(req.userId, book.id);

    res.json({
      success: true,
      book: {
        ...book,
        rounds_used: roundInfo?.rounds_used || 0,
        is_unlocked: roundInfo?.is_unlocked || false,
      },
    });
  } catch (err) {
    console.error('获取书籍详情失败:', err);
    res.status(500).json({ error: '获取书籍详情失败' });
  }
});

module.exports = router;
