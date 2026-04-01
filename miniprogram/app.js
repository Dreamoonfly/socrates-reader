const API_BASE = 'http://localhost:3000/api';

App({
  globalData: {
    userId: null,
    userInfo: null,
    API_BASE,
  },

  onLaunch() {
    // 检查本地存储的用户信息
    const userId = wx.getStorageSync('userId');
    if (userId) {
      this.globalData.userId = userId;
    }
  },

  /**
   * 登录并获取 userId
   */
  login() {
    return new Promise((resolve, reject) => {
      wx.login({
        success: (res) => {
          if (res.code) {
            wx.request({
              url: `${API_BASE}/auth/login`,
              method: 'POST',
              data: { code: res.code },
              success: (resp) => {
                if (resp.data.success) {
                  this.globalData.userId = resp.data.userId;
                  wx.setStorageSync('userId', resp.data.userId);
                  resolve(resp.data.userId);
                } else {
                  reject(new Error('登录失败'));
                }
              },
              fail: reject,
            });
          } else {
            reject(new Error('获取 code 失败'));
          }
        },
        fail: reject,
      });
    });
  },

  /**
   * 确保已登录
   */
  async ensureLogin() {
    if (this.globalData.userId) return this.globalData.userId;
    return this.login();
  },
});
