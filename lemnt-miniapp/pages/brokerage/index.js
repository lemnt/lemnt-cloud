const { registerPage } = require('../../services/theme');
const config = require('../../config');
const runtime = require('../../services/orderRuntime');
const { createBrokerageClient } = require('../../services/brokerage');

const TYPE_LABEL = { 1: '钱包', 2: '银行卡', 3: '微信收款码', 4: '支付宝收款码' };
const STATUS_LABEL = { 0: '待结算', 1: '已结算', 2: '已取消' };
const WITHDRAW_LABEL = {
  0: '审核中',
  10: '审核通过',
  11: '提现成功',
  20: '审核不通过',
  21: '提现失败',
};

const emptyForm = {
  bindId: '',
  price: '',
  type: 1,
  userName: '',
  userAccount: '',
  qrCodeUrl: '',
  bankName: '',
  bankAddress: '',
};

registerPage({
  data: {
    ready: config.memberApiReady,
    loading: false,
    error: '',
    success: '',
    loggedIn: false,
    user: null,
    records: [],
    withdraws: [],
    ...emptyForm,
  },
  onLoad() {
    runtime.attach(this);
    this.brokerage = createBrokerageClient({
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
    const memberId = runtime.current()?.memberId;
    if (this.lastMemberId && this.lastMemberId !== memberId) this.onSessionLost();
    this.lastMemberId = memberId;
    const loggedIn = !!memberId;
    this.setData({ loggedIn });
    if (loggedIn && runtime.requireLogin()) this.reload();
  },
  onSessionLost() {
    this.setData({
      ...emptyForm,
      success: '',
      user: null,
      records: [],
      withdraws: [],
      loggedIn: false,
      error: '会员已切换，请重新登录',
    });
  },
  login() {
    wx.navigateTo({ url: '/pages/member-login/index' });
  },
  reload() {
    return runtime.run(this, () => this.loadData());
  },
  async loadData() {
    const token = runtime.current()?.accessToken;
    const user = await this.brokerage.user();
    const records = await this.brokerage.records();
    const withdraws = await this.brokerage.withdraws();
    if (token !== runtime.current()?.accessToken) throw Error('会员已切换');
    this.setData({
      user,
      records: records.records.map((row) => ({
        ...row,
        statusLabel: STATUS_LABEL[row.status] || row.status,
      })),
      withdraws: withdraws.records.map((row) => ({
        ...row,
        typeLabel: TYPE_LABEL[row.type] || row.type,
        statusLabel: WITHDRAW_LABEL[row.status] || row.status,
      })),
    });
  },
  input(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },
  chooseType(event) {
    this.setData({ type: Number(event.detail.value) + 1 });
  },
  bind() {
    return runtime.run(this, async () => {
      if (!this.data.bindId.trim()) throw new Error('请输入推广员编号');
      await this.brokerage.bind(this.data.bindId.trim());
      this.setData({ bindId: '', success: '推广员已绑定' });
      await this.loadData();
    });
  },
  withdraw() {
    return runtime.run(this, async () => {
      // 只缓存会员自己的请求号。结果不明时先核对原单，避免重复扣款。
      this.setData({ success: '' });
      const session = runtime.current();
      if (!session?.memberId || !session.accessToken) throw Error('请先完成会员登录');
      const key = 'brokerage.withdraw.' + session.memberId;
      let requestNo = wx.getStorageSync(key);
      if (requestNo) {
        const page = await this.brokerage.withdraws();
        if (runtime.current()?.accessToken !== session.accessToken) throw Error('会员已切换');
        if (page.records.some((row) => row.requestNo === requestNo)) {
          wx.removeStorageSync(key);
          this.setData({ price: '', success: '上次提现已受理，请核对记录，本次未重复提交' });
          await this.loadData();
          return;
        }
      } else {
        requestNo = 'WD-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        wx.setStorageSync(key, requestNo);
      }
      await this.brokerage.createWithdraw({
        requestNo,
        price: this.data.price,
        type: this.data.type,
        userName: this.data.userName,
        userAccount: this.data.userAccount,
        qrCodeUrl: this.data.qrCodeUrl,
        bankName: this.data.bankName,
        bankAddress: this.data.bankAddress,
      });
      wx.removeStorageSync(key);
      this.setData({ price: '', success: '提现申请已提交' });
      await this.loadData();
    });
  },
  refresh() {
    return this.reload();
  },
});
