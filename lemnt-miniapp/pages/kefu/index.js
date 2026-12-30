const { registerPage } = require('../../services/theme');
const config = require('../../config');
const runtime = require('../../services/orderRuntime');
const { createKefuClient } = require('../../services/kefu');
const { safeLink, goTo } = require('../../services/diyRender');

registerPage({
  data: {
    ready: config.memberApiReady,
    loading: false,
    error: '',
    loggedIn: false,
    conversation: null,
    messages: [],
    browsingHistory: false,
    hasOlder: false,
    content: '',
    imageMode: false,
  },
  onLoad() {
    runtime.attach(this);
    this.kefu = createKefuClient({
      request: (options) =>
        new Promise((resolve, reject) =>
          wx.request({
            ...options,
            success: resolve,
            fail: () => reject(Error('网络未确认，请刷新核验')),
          }),
        ),
      baseUrl: config.apiBaseUrl,
      ready: config.memberApiReady,
      getMemberToken: () => getApp().globalData.memberSession?.accessToken,
    });
  },
  onShow() {
    const token = runtime.current()?.accessToken;
    const loggedIn = !!runtime.current();
    if (token !== this.ownerToken) {
      this.sequence = (this.sequence || 0) + 1;
      this.ownerToken = token;
      this.sendIntent = null;
      this.setData({ conversation: null, messages: [], browsingHistory: false, hasOlder: false, content: '', imageMode: false, error: '' });
    }
    this.setData({ loggedIn });
    if (!loggedIn) return;
    if (runtime.requireLogin()) this.reload();
    this.timer = setInterval(() => this.silentRefresh(), 5000);
  },
  onHide() {
    clearInterval(this.timer);
  },
  onUnload() {
    clearInterval(this.timer);
  },
  onSessionLost() {
    this.sequence = (this.sequence || 0) + 1;
    this.ownerToken = null;
    this.sendIntent = null;
    this.setData({
      content: '',
      imageMode: false,
      conversation: null,
      messages: [],
      loggedIn: false,
      browsingHistory: false,
      hasOlder: false,
      error: '会员已切换，请重新登录',
    });
  },
  login() {
    wx.navigateTo({ url: '/pages/member-login/index' });
  },
  reload() {
    return runtime.run(this, async () => {
      await this.load();
      await this.kefu.read();
    });
  },
  async silentRefresh() {
    if (this.data.loading || this.data.browsingHistory || this.pendingPoll) return;
    this.pendingPoll = true;
    try {
      await this.load();
    } catch (e) {
      /* 轮询失败不覆盖现有消息 */
    } finally {
      this.pendingPoll = false;
    }
  },
  async load(beforeId) {
    const sequence = this.sequence = (this.sequence || 0) + 1;
    const token = runtime.current()?.accessToken;
    const conversation = await this.kefu.conversation();
    if (token !== runtime.current()?.accessToken) throw Error('会员已切换');
    const messages = conversation ? await this.kefu.messages(50, beforeId) : [];
    if (token !== runtime.current()?.accessToken) throw Error('会员已切换');
    if (sequence !== this.sequence) return;
    if (beforeId && !messages.length) {
      this.setData({ hasOlder: false });
      return;
    }
    this.setData({
      conversation,
      browsingHistory: !!beforeId,
      hasOlder: messages.length === 50,
      messages: messages.map((item) => {
        const url = item.contentType === 2 ? safeLink(item.content) : '';
        return { ...item, imageUrl: url.startsWith('https://') ? url : '' };
      }),
      error: '',
    });
  },
  older() {
    if (this.data.loading || !this.data.hasOlder || !this.data.messages.length) return;
    const cursor = this.data.messages[0].id;
    return runtime.run(this, () => this.load(cursor));
  },
  input(event) {
    if (event.detail.value !== this.data.content) this.sendIntent = null;
    this.setData({ content: event.detail.value });
  },
  toggleImage(event) {
    if (event.detail.value !== this.data.imageMode) this.sendIntent = null;
    this.setData({ imageMode: event.detail.value });
  },
  send() {
    return runtime.run(this, async () => {
      const content = this.data.content.trim();
      if (!content) throw new Error('请输入消息内容');
      const imageMode = this.data.imageMode;
      if (imageMode && !safeLink(content).startsWith('https://'))
        throw Error('请输入合法 HTTPS 图片地址');
      const token = runtime.current()?.accessToken;
      if (!this.sendIntent || this.sendIntent.token !== token || this.sendIntent.content !== content || this.sendIntent.imageMode !== imageMode) {
        this.sendIntent = { token, content, imageMode, id: 'K-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2) };
      }
      const intent = this.sendIntent;
      await this.kefu.send(content, imageMode ? 2 : 1, intent.id);
      if (token !== runtime.current()?.accessToken) throw Error('会员已切换');
      if (this.sendIntent === intent && this.data.content.trim() === content && this.data.imageMode === imageMode) {
        this.sendIntent = null;
        this.setData({ content: '' });
      }
      await this.load();
    });
  },
  refresh() {
    return this.reload();
  },
  goImage(event) {
    const url = safeLink(event.currentTarget.dataset.url);
    if (!url) return;
    if (url.startsWith('https://') && typeof wx.previewImage === 'function') {
      wx.previewImage({ current: url, urls: [url] });
    } else goTo(url);
  },
});
