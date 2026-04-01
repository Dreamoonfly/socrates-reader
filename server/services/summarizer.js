const { generateSummary } = require('./deepseek');
const { parseBook } = require('./parser');
const fs = require('fs');
const path = require('path');

/**
 * 处理书籍上传后的完整流程
 * 1. 解析文件
 * 2. 保存解析后的文本
 * 3. 生成摘要
 */
async function processBookUpload(bookId, filePath, title) {
  try {
    console.log(`📚 开始处理书籍: ${title} (${bookId})`);

    // 1. 解析文件
    const content = await parseBook(filePath);
    console.log(`📄 解析完成，字数: ${content.length}`);

    // 2. 保存解析后的文本
    const contentPath = filePath + '.content.txt';
    fs.writeFileSync(contentPath, content, 'utf-8');

    // 3. 生成摘要
    console.log(`🤖 正在生成摘要...`);
    const summary = await generateSummary(content, title);
    const summaryStr = JSON.stringify(summary, null, 2);
    console.log(`✅ 摘要生成完成`);

    return { contentPath, summary: summaryStr, contentLength: content.length };
  } catch (err) {
    console.error(`❌ 书籍处理失败:`, err.message);
    throw err;
  }
}

module.exports = { processBookUpload };
