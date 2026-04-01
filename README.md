# 苏格拉底读书 🏛️

苏格拉底式 AI 读书小程序。通过提问式教学，帮你真正理解和掌握书中的内容。

## 功能

- 📖 上传电子书（TXT/PDF/EPUB）
- 🤖 AI 自动生成书籍结构化摘要
- 💬 苏格拉底式对话教学（永远不给答案，只问问题）
- 📊 掌握学习法（证明掌握才推进下一概念）
- 🔐 免费 5 轮 / 注册 50 轮 / 付费无限轮

## 技术栈

- **前端**: 微信小程序原生
- **后端**: Node.js + Express
- **数据库**: SQLite (better-sqlite3)
- **AI**: DeepSeek V3.2 API

## 快速开始

### 1. 安装依赖

```bash
cd socrates-reader
npm install
```

### 2. 配置 API Key

在 `server/services/deepseek.js` 中配置你的 DeepSeek API Key，或设置环境变量：

```bash
export DEEPSEEK_API_KEY=your_api_key_here
```

### 3. 启动后端

```bash
npm run dev
```

服务启动在 http://localhost:3000

### 4. 配置小程序

1. 下载并安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 导入项目：选择 `miniprogram` 目录
3. 填写你的小程序 AppID（在微信公众平台注册获取）
4. 在开发工具中勾选「不校验合法域名」（本地开发用）

### 5. 测试

后端 API：
- `GET /api/health` — 健康检查
- `POST /api/auth/login` — 登录
- `POST /api/books/upload` — 上传书籍
- `GET /api/books` — 获取书籍列表
- `POST /api/chat` — 对话（SSE 流式）

## 项目结构

```
socrates-reader/
├── server/
│   ├── index.js              # Express 入口
│   ├── routes/
│   │   ├── auth.js           # 微信登录
│   │   ├── books.js          # 书籍上传/管理
│   │   └── chat.js           # 对话接口
│   ├── services/
│   │   ├── deepseek.js       # DeepSeek API 封装
│   │   ├── parser.js         # 文件解析
│   │   └── summarizer.js     # 书籍摘要生成
│   ├── db/
│   │   ├── index.js          # 数据库初始化
│   │   └── schema.sql        # 表结构
│   └── middleware/
│       └── auth.js           # 登录验证
├── miniprogram/
│   ├── pages/
│   │   ├── index/            # 书架首页
│   │   ├── upload/           # 上传页面
│   │   ├── chat/             # 对话页面
│   │   └── me/               # 个人中心
│   ├── app.js
│   └── app.json
├── data/                     # 数据目录（自动创建）
├── package.json
└── README.md
```

## 开发路线

- [x] 后端骨架 + SQLite
- [x] 文件解析（TXT/PDF/EPUB）
- [x] DeepSeek 对话 + 流式输出
- [x] 小程序前端（书架 + 上传 + 对话）
- [x] 登录 + 轮数限制
- [ ] 微信支付集成
- [ ] 书籍内容分段检索（RAG）
- [ ] 学习进度追踪

## License

MIT
