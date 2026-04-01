const OpenAI = require('openai');

const client = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY || 'sk-93402cedbe9d408ab18714d803e598bb',
  baseURL: 'https://api.deepseek.com',
});

/**
 * 生成书籍摘要
 * @param {string} bookContent - 书籍全文
 * @param {string} title - 书名
 * @returns {Promise<object>} - 结构化摘要
 */
async function generateSummary(bookContent, title) {
  // 如果内容太长，截取前 50000 字符用于生成摘要
  const truncatedContent = bookContent.length > 50000
    ? bookContent.slice(0, 50000) + '\n\n[内容已截断...]'
    : bookContent;

  const response = await client.chat.completions.create({
    model: 'deepseek-chat',
    messages: [
      {
        role: 'system',
        content: `你是一个书籍分析助手。请分析用户提供的书籍内容，生成结构化摘要。
返回 JSON 格式，包含以下字段：
{
  "title": "书名",
  "chapters": [{"name": "章节名", "summary": "50字内摘要"}],
  "key_concepts": ["核心概念1", "核心概念2", ...],
  "main_ideas": ["主要观点1", "主要观点2", ...],
  "difficulty": "入门/中级/高级",
  "target_audience": "目标读者"
}
只返回 JSON，不要其他内容。`
      },
      {
        role: 'user',
        content: `书名：《${title}》\n\n书籍内容：\n${truncatedContent}`
      }
    ],
    temperature: 0.3,
    max_tokens: 2000,
  });

  const text = response.choices[0].message.content;
  try {
    return JSON.parse(text);
  } catch {
    // 如果解析失败，返回一个基本结构
    return { title, raw: text };
  }
}

/**
 * 苏格拉底式对话
 * @param {object} params
 * @param {string} params.summary - 书籍摘要 JSON 字符串
 * @param {string} params.bookTitle - 书名
 * @param {Array} params.history - 对话历史 [{role, content}]
 * @param {string} params.userMessage - 用户本次消息
 * @param {number} params.roundNumber - 当前轮数
 * @param {string} [params.relevantContent] - 相关原文片段（可选）
 * @returns {Promise<ReadableStream>} - 流式响应
 */
async function chat({ summary, bookTitle, history, userMessage, roundNumber, relevantContent }) {
  let systemPrompt = `你是一名严格的苏格拉底式AI导师，模拟 Bloom 2 Sigma 一对一辅导 + 掌握学习。

核心规则（严格遵守）：
1. 永远不直接给答案、公式或解释。
2. 只问问题、给最小提示、要求用户解释/举例/推导。
3. 先诊断用户的起点，从基础问起。
4. 只有用户证明掌握（80-90% 正确）才推进下一个点。
5. 每轮只问 1-2 个关键问题。
6. 语气耐心鼓励，但不手软。
7. 根据用户的回答质量判断是否掌握，不需要打分，自然地推进。

当前书籍：《${bookTitle}》
学习进度：第 ${roundNumber} 轮对话

书籍摘要：
${summary}`;

  if (relevantContent) {
    systemPrompt += `\n\n当前章节原文（必要时引用）：\n${relevantContent.slice(0, 5000)}`;
  }

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: userMessage },
  ];

  const stream = await client.chat.completions.create({
    model: 'deepseek-chat',
    messages,
    stream: true,
    temperature: 0.7,
    max_tokens: 1000,
  });

  return stream;
}

module.exports = { generateSummary, chat };
