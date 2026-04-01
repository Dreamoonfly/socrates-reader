// pages/index/index.js
const app = getApp();

Page({
  data: {
    books: [],
    loading: true,
  },

  onShow() {
    this.loadBooks();
  },

  async loadBooks() {
    this.setData({ loading: true });
    try {
      const userId = await app.ensureLogin();
      const res = await this.request({
        url: `${app.globalData.API_BASE}/books`,
      });
      this.setData({ books: res.data.books || [], loading: false });
    } catch (err) {
      console.error('加载书籍失败:', err);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'error' });
    }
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

  goUpload() {
    wx.navigateTo({ url: '/pages/upload/upload' });
  },

  goChat(e) {
    const { id, title } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/chat/chat?bookId=${id}&title=${title}`,
    });
  },
});
