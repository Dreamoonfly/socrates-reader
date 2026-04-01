const express = require('express');
const router = express.Router();
const fs = require('fs');
const db = require('../db');
const { chat } = require('../services/deepseek');

const FREE_LIMIT = 5;
const UNLOCK_LIMIT = 50;

/**
 * POST /api/chat
 * 发送对话消息（SSE 流式响应）
 * body: { bookId, message }
 */
router.post('/', async (req, res) => {
  try {
    const userId = req.userId;
    const { bookId, message } = req.body;

    if (!bookId || !message) {
      return res.status(400).json({ error: '缺少必要参数' });
    }

    // 获取书籍信息
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(bookId);
    if (!book) {
      return res.status(404).json({ error: '书籍不存在' });
    }
    if (!book.summary) {
      return res.status(400).json({ error: '书籍还在解析中，请稍后再试' });
    }

    // 检查轮数限制
    let roundInfo = db.prepare(
      'SELECT * FROM user_book_rounds WHERE user_id = ? AND book_id = ?'
    ).get(userId, bookId);

    if (!roundInfo) {
      db.prepare(
        'INSERT INTO user_book_rounds (user_id, book_id, rounds_used, is_unlocked) VALUES (?, ?, 0, FALSE)'
      ).run(userId, bookId);
      roundInfo = { rounds_used: 0, is_unlocked: false };
    }

    // 判断是否超限
    const limit = roundInfo.is_unlocked ? UNLOCK_LIMIT : FREE_LIMIT;
    if (roundInfo.rounds_used >= limit) {
      return res.status(403).json({
        error: roundInfo.is_unlocked ? '已达对话轮数上限' : '免费轮数已用完，请注册解锁',
        needRegister: !roundInfo.is_unlocked,
        roundsUsed: roundInfo.rounds_used,
        limit,
      });
    }

    const roundNumber = roundInfo.rounds_used + 1;

    // 获取最近的对话历史（最多 10 轮）
    const history = db.prepare(`
      SELECT role, content FROM conversations 
      WHERE user_id = ? AND book_id = ? 
      ORDER BY created_at DESC 
      LIMIT 20
    `).all(userId, bookId).reverse();

    // 保存用户消息
    db.prepare(
      'INSERT INTO conversations (user_id, book_id, role, content, round_number) VALUES (?, ?, ?, ?, ?)'
    ).run(userId, bookId, 'user', message, roundNumber);

    // 读取相关原文内容（从 content 中取一段）
    let relevantContent = '';
    if (book.content_path && fs.existsSync(book.content_path)) {
      const fullContent = fs.readFileSync(book.content_path, 'utf-8');
      // 取前 8000 字作为上下文
      relevantContent = fullContent.slice(0, 8000);
    }

    // 设置 SSE 响应头
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // 调用 DeepSeek 流式对话
    const stream = await chat({
      summary: book.summary,
      bookTitle: book.title,
      history,
      userMessage: message,
      roundNumber,
      relevantContent,
    });

    let fullResponse = '';

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    // 保存助手回复
    db.prepare(
      'INSERT INTO conversations (user_id, book_id, role, content, round_number) VALUES (?, ?, ?, ?, ?)'
    ).run(userId, bookId, 'assistant', fullResponse, roundNumber);

    // 更新轮数
    db.prepare(`
      UPDATE user_book_rounds 
      SET rounds_used = rounds_used + 1, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ? AND book_id = ?
    `).run(userId, bookId);

    // 发送完成信号
    res.write(`data: ${JSON.stringify({ done: true, roundNumber, roundsUsed: roundNumber })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();

  } catch (err) {
    console.error('对话失败:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: '对话失败: ' + err.message });
    } else {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    }
  }
});

/**
 * GET /api/chat/history/:bookId
 * 获取对话历史
 */
router.get('/history/:bookId', (req, res) => {
  try {
    const userId = req.userId;
    const { bookId } = req.params;

    const conversations = db.prepare(`
      SELECT role, content, round_number, created_at 
      FROM conversations 
      WHERE user_id = ? AND book_id = ?
      ORDER BY created_at ASC
    `).all(userId, bookId);

    const roundInfo = db.prepare(
      'SELECT * FROM user_book_rounds WHERE user_id = ? AND book_id = ?'
    ).get(userId, bookId);

    res.json({
      success: true,
      conversations,
      roundsUsed: roundInfo?.rounds_used || 0,
      isUnlocked: roundInfo?.is_unlocked || false,
      limit: roundInfo?.is_unlocked ? UNLOCK_LIMIT : FREE_LIMIT,
    });
  } catch (err) {
    console.error('获取对话历史失败:', err);
    res.status(500).json({ error: '获取对话历史失败' });
  }
});

module.exports = router;
