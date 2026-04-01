const app = getApp();

Page({
  data: {
    bookId: '',
    bookTitle: '',
    messages: [],
    inputText: '',
    sending: false,
    roundsUsed: 0,
    limit: 5,
    isUnlocked: false,
  },

  onLoad(options) {
    this.setData({
      bookId: options.bookId,
      bookTitle: decodeURIComponent(options.title || ''),
    });
    wx.setNavigationBarTitle({ title: this.data.bookTitle });
    this.loadHistory();
  },

  request(options) {
    return new Promise((resolve, reject) => {
      wx.request({
        ...options,
        header: {
          'Content-Type': 'application/json',
          'X-User-Id': app.globalData.userId,
          ...options.header,
        },
        success: resolve,
        fail: reject,
      });
    });
  },

  async loadHistory() {
    try {
      const res = await this.request({
        url: `${app.globalData.API_BASE}/chat/history/${this.data.bookId}`,
      });
      if (res.data.success) {
        this.setData({
          messages: res.data.conversations.map(c => ({
            role: c.role,
            content: c.content,
          })),
          roundsUsed: res.data.roundsUsed,
          limit: res.data.limit,
          isUnlocked: res.data.isUnlocked,
        });
        this.scrollToBottom();
      }
    } catch (err) {
      console.error('加载历史失败:', err);
    }
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  async sendMessage() {
    const { inputText, sending, bookId, roundsUsed, limit } = this.data;
    if (!inputText.trim() || sending) return;

    if (roundsUsed >= limit) {
      wx.showModal({
        title: '对话轮数已用完',
        content: this.data.isUnlocked ? '已达对话上限' : '免费 5 轮已用完，注册可解锁 50 轮',
        confirmText: this.data.isUnlocked ? '知道了' : '去注册',
      });
      return;
    }

    const userMessage = inputText.trim();
    this.setData({ inputText: '', sending: true });

    // 先添加用户消息和 AI 占位
    const messages = this.data.messages.concat([
      { role: 'user', content: userMessage },
      { role: 'assistant', content: '' },
    ]);
    this.setData({ messages });
    this.scrollToBottom();

    try {
      // 使用 SSE 流式接收
      const userId = app.globalData.userId;
      const requestTask = wx.request({
        url: `${app.globalData.API_BASE}/chat`,
        method: 'POST',
        header: {
          'Content-Type': 'application/json',
          'X-User-Id': userId,
        },
        data: { bookId, message: userMessage },
        enableChunked: true,
        success: () => {},
        fail: (err) => {
          console.error('对话失败:', err);
          this.setData({ sending: false });
          wx.showToast({ title: '发送失败', icon: 'error' });
        },
      });

      let accumulatedContent = '';

      requestTask.onChunkReceived((res) => {
        try {
          const chunk = new Uint8Array(res.data);
          const text = new TextDecoder().decode(chunk);

          // 解析 SSE 数据
          const lines = text.split('\n');
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6).trim();
              if (dataStr === '[DONE]') {
                this.setData({ sending: false });
                return;
              }
              try {
                const data = JSON.parse(dataStr);
                if (data.content) {
                  accumulatedContent += data.content;
                  const msgs = this.data.messages;
                  msgs[msgs.length - 1].content = accumulatedContent;
                  this.setData({ messages: msgs });
                  this.scrollToBottom();
                }
                if (data.done) {
                  this.setData({
                    roundsUsed: data.roundsUsed,
                    sending: false,
                  });
                }
              } catch {}
            }
          }
        } catch (err) {
          console.error('解析 chunk 失败:', err);
        }
      });
    } catch (err) {
      console.error('发送失败:', err);
      this.setData({ sending: false });
    }
  },

  scrollToBottom() {
    wx.nextTick(() => {
      this.setData({ scrollTop: 999999 });
    });
  },
});
