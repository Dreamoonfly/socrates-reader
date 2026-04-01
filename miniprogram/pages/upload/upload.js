// pages/upload/upload.js
const app = getApp();

Page({
  data: {
    title: '',
    author: '',
    filePath: '',
    fileName: '',
    uploading: false,
  },

  chooseFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['txt', 'pdf', 'epub'],
      success: (res) => {
        const file = res.tempFiles[0];
        this.setData({
          filePath: file.path,
          fileName: file.name,
          title: this.data.title || file.name.replace(/\.[^.]+$/, ''),
        });
      },
    });
  },

  onTitleInput(e) {
    this.setData({ title: e.detail.value });
  },

  onAuthorInput(e) {
    this.setData({ author: e.detail.value });
  },

  async upload() {
    const { title, filePath } = this.data;
    if (!filePath) {
      wx.showToast({ title: '请先选择文件', icon: 'error' });
      return;
    }
    if (!title.trim()) {
      wx.showToast({ title: '请输入书名', icon: 'error' });
      return;
    }

    this.setData({ uploading: true });

    try {
      const userId = await app.ensureLogin();

      wx.uploadFile({
        url: `${app.globalData.API_BASE}/books/upload`,
        filePath: this.data.filePath,
        name: 'file',
        header: {
          'X-User-Id': userId,
        },
        formData: {
          title: this.data.title,
          author: this.data.author,
        },
        success: (res) => {
          const data = JSON.parse(res.data);
          if (data.success) {
            wx.showToast({ title: '上传成功', icon: 'success' });
            setTimeout(() => wx.navigateBack(), 1500);
          } else {
            wx.showToast({ title: data.error || '上传失败', icon: 'error' });
          }
        },
        fail: (err) => {
          console.error('上传失败:', err);
          wx.showToast({ title: '上传失败', icon: 'error' });
        },
        complete: () => {
          this.setData({ uploading: false });
        },
      });
    } catch (err) {
      console.error('上传失败:', err);
      this.setData({ uploading: false });
      wx.showToast({ title: '请先登录', icon: 'error' });
    }
  },
});
