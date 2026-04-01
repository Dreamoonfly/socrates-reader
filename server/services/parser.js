const fs = require('fs');
const path = require('path');

/**
 * 解析 TXT 文件
 */
function parseTXT(filePath) {
  return fs.readFileSync(filePath, 'utf-8');
}

/**
 * 解析 PDF 文件
 */
async function parsePDF(filePath) {
  const pdfParse = require('pdf-parse');
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return data.text;
}

/**
 * 解析 EPUB 文件
 */
async function parseEPUB(filePath) {
  // EPUB 本质是 ZIP，里面是 XHTML
  // 使用简单的 XML 提取方式
  const AdmZip = require('adm-zip');
  const zip = new AdmZip(filePath);
  const entries = zip.getEntries();

  let text = '';
  for (const entry of entries) {
    if (entry.entryName.endsWith('.xhtml') || entry.entryName.endsWith('.html')) {
      const content = entry.getData().toString('utf-8');
      // 简单去除 HTML 标签
      const cleanText = content
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ')
        .trim();

      if (cleanText.length > 50) {
        text += cleanText + '\n\n';
      }
    }
  }

  return text.trim();
}

/**
 * 根据文件类型解析
 */
async function parseBook(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case '.txt':
      return parseTXT(filePath);
    case '.pdf':
      return parsePDF(filePath);
    case '.epub':
      return parseEPUB(filePath);
    default:
      throw new Error(`不支持的文件格式: ${ext}`);
  }
}

/**
 * 提取书名（从文件名）
 */
function extractTitle(filePath) {
  const basename = path.basename(filePath, path.extname(filePath));
  // 去除常见的文件名噪音
  return basename
    .replace(/[\[\(（].*?[\]\)）]/g, '')
    .replace(/_+/g, ' ')
    .replace(/-+/g, ' ')
    .trim() || '未命名书籍';
}

module.exports = { parseBook, extractTitle };
