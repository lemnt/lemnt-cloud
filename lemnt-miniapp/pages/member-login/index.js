const { registerPage } = require('../../services/theme');
const runtime = require('../../services/memberRuntime');
registerPage({
  data: { ready: runtime.ready, loading: false, error: '', success: '', mobile: '', password: '' },
  onLoad() {
    runtime.attach(this);
  },
  onUnload() {
    this.setData({ password: '' });
  },
  input(e) {
    const key = e.currentTarget.dataset.field;
    if (['mobile', 'password'].includes(key)) this.setData({ [key]: runtime.input(e) });
  },
  submit() {
    return runtime.run(this, async () => {
      await this.client.passwordLogin(this.data.mobile, this.data.password);
      this.setData({ password: '', success: '登录成功' });
      if (typeof getCurrentPages === 'function' && getCurrentPages().length > 1) {
        wx.navigateBack({ delta: 1, fail: () => wx.reLaunch({ url: '/pages/member/index' }) });
      } else wx.redirectTo({ url: '/pages/member/index' });
    });
  },
});
