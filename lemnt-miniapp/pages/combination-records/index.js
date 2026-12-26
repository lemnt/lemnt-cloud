const { registerPage } = require('../../services/theme');
const config = require('../../config');
const { createCombinationClient } = require('../../services/combination');

registerPage({
  data: {
    ready: config.memberApiReady,
    loading: false,
    error: '',
    loggedIn: false,
    id: '',
    detail: null,
    rows: [],
    pageNum: 1,
    total: 0,
  },
  onLoad(options) {
    this.client = createCombinationClient({
      baseUrl: config.apiBaseUrl,
      ready: config.memberApiReady,
      getMemberToken: () => getApp().globalData.memberSession?.accessToken,
      request: (options) =>
        new Promise((resolve, reject) =>
          wx.request({
            ...options,
            success: resolve,
            fail: () => reject(Error('请求未确认，请刷新核验')),
          }),
        ),
    });
    this.setData({ id: options.id || '' });
  },
  onShow() {
    this.setData({
      loggedIn: !!getApp().globalData.memberSession,
      rows: [],
      total: 0,
      detail: null,
      pageNum: 1,
    });
    if (!this.data.ready) return;
    if (this.data.id) return this.loadDetail();
    return this.reload();
  },
  async run(work) {
    if (this.data.loading) return;
    this.setData({ loading: true, error: '' });
    const token = getApp().globalData.memberSession?.accessToken;
    try {
      await work();
    } catch (e) {
      this.setData({ error: e.message || '拼团记录读取失败' });
    } finally {
      if (token !== getApp().globalData.memberSession?.accessToken)
        this.setData({
          rows: [],
          total: 0,
          detail: null,
          loggedIn: !!getApp().globalData.memberSession,
          error: '会员已切换，请重新读取',
        });
      this.setData({ loading: false });
    }
  },
  async read(pageNum) {
    const result = await this.client.records({ pageNum });
    this.setData({ rows: result.records, total: result.total, pageNum });
  },
  reload() {
    return this.run(() => this.read(1));
  },
  loadDetail() {
    return this.run(async () => {
      if (!/^[1-9]\d{0,18}$/.test(this.data.id)) throw Error('拼团记录编号不合法');
      this.setData({ detail: await this.client.record(this.data.id) });
    });
  },
  page(e) {
    if (this.data.id) return;
    return this.run(async () => {
      const next = this.data.pageNum + Number(e.currentTarget.dataset.delta);
      if (next < 1 || (next - 1) * 20 >= this.data.total) return;
      await this.read(next);
    });
  },
  open(e) {
    const row = this.data.rows.find((item) => item.id === e.currentTarget.dataset.id);
    if (!row) return;
    const id = row.headId && row.headId !== '0' ? row.headId : row.id;
    wx.navigateTo({ url: '/pages/combination-records/index?id=' + encodeURIComponent(id) });
  },
  login() {
    wx.navigateTo({ url: '/pages/member-login/index' });
  },
});
