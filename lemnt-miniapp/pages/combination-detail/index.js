const { registerPage } = require('../../services/theme');
const config = require('../../config');
const { createCombinationClient } = require('../../services/combination');
const { createMemberClient } = require('../../services/member');
const { createPromotionOrderHelper } = require('../../services/promotionOrderPage');
const {
  activityPresentation,
  selectActivitySku,
  activitySelection,
} = require('../../services/activityPresentation');

registerPage({
  data: {
    ready: config.memberApiReady,
    loggedIn: false,
    loading: false,
    error: '',
    id: '',
    activity: null,
    heads: [],
    address: null,
    addresses: [],
    addressIndex: 0,
    selectedSkuId: '',
    selectedSku: null,
    pendingOrder: null,
    order: null,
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
    this.memberClient = createMemberClient({
      request: (options) =>
        new Promise((resolve, reject) =>
          wx.request({
            ...options,
            success: resolve,
            fail: () => reject(Error('请求未确认，请刷新核验')),
          }),
        ),
      baseUrl: config.apiBaseUrl,
      ready: config.memberApiReady,
      getSession: () => getApp().globalData.memberSession,
      setSession: (value) => {
        getApp().globalData.memberSession = value;
      },
    });
    this.helper = createPromotionOrderHelper({
      type: 'COMBINATION',
      client: this.client,
      memberClient: this.memberClient,
    });
    this.setData({ id: options.id || '' });
    if (this.data.ready) return this.reload();
  },
  async run(work) {
    if (this.data.loading) return;
    this.setData({ loading: true, error: '' });
    try {
      await work();
    } catch (e) {
      this.setData({ error: e.message || '拼团详情读取失败' });
    } finally {
      try {
        if (this.helper) this.setData({ pendingOrder: this.helper.pending() });
      } catch (error) {
        this.setData({ error: error.message });
      }
      this.setData({ loading: false });
    }
  },
  reload() {
    return this.run(async () => {
      if (!/^[1-9]\d{0,18}$/.test(this.data.id)) throw Error('拼团活动编号不合法');
      const activity = await activityPresentation(await this.client.activity(this.data.id));
      const heads = await this.client.heads(this.data.id);
      this.setData({ ...activitySelection(activity, this.data.selectedSkuId), heads });
    });
  },
  onShow() {
    if (this.data.ready) return this.loadAddress();
  },
  async loadAddress() {
    try {
      const session = getApp().globalData.memberSession;
      const member = session?.memberId || null;
      this.setData({ loggedIn: !!member });
      if (this.addressOwner !== member)
        this.setData({ order: null, address: null, pendingOrder: null });
      this.addressOwner = member;
      const pendingOrder = this.helper.pending();
      const addresses = await this.helper.loadAddresses();
      if (getApp().globalData.memberSession?.memberId !== session?.memberId) {
        this.setData({ address: null, addresses: [], order: null, pendingOrder: null });
        return;
      }
      const previous = addresses.findIndex((row) => row.id === this.data.address?.id);
      const defaultIndex = addresses.findIndex((row) => row.defaultStatus);
      const addressIndex = previous >= 0 ? previous : Math.max(0, defaultIndex);
      this.setData({
        addresses,
        addressIndex,
        address: addresses[addressIndex] || null,
        pendingOrder,
      });
    } catch (e) {
      this.setData({ error: e.message || '收货地址读取失败' });
    }
  },
  join(e) {
    return this.run(async () => {
      if (this.data.order) throw Error('订单已创建，请查看原订单');
      if (this.data.pendingOrder) throw Error('请先重试原活动提单');
      if (!this.data.activity) throw Error('请先刷新拼团详情');
      const address = await this.helper.loadAddress(this.data.address?.id);
      if (!address) throw Error('请先在会员中心添加收货地址');
      const product = this.data.activity.products.find(
        (row) => row.skuId === this.data.selectedSkuId,
      );
      if (!product || product.stock === 0) throw Error('拼团商品不存在');
      const headId =
        e && e.currentTarget && e.currentTarget.dataset && e.currentTarget.dataset.head
          ? e.currentTarget.dataset.head
          : undefined;
      const order = await this.helper.submit({
        activityId: this.data.activity.id,
        skuId: product.skuId,
        quantity: 1,
        addressId: address.id,
        headId,
      });
      this.setData({ address, order });
    });
  },
  openRecord(e) {
    wx.navigateTo({ url: '/pages/combination-records/index?id=' + e.currentTarget.dataset.id });
  },
  selectSku(e) {
    selectActivitySku(this, e);
  },
  chooseAddress(e) {
    if (this.data.loading || this.data.pendingOrder || this.data.order) return;
    const index = Number(e.detail.value);
    if (Number.isInteger(index) && this.data.addresses[index])
      this.setData({ addressIndex: index, address: this.data.addresses[index] });
  },
  manageAddresses() {
    wx.navigateTo({ url: '/pages/member-addresses/index' });
  },
  login() {
    wx.navigateTo({ url: '/pages/member-login/index' });
  },
  retryOrder() {
    return this.run(async () => {
      const order = await this.helper.retry();
      this.setData({ order });
    });
  },
  goOrder() {
    const order = this.data.order;
    if (!order) return;
    wx.navigateTo({
      url: '/pages/order-detail/index?orderNo=' + encodeURIComponent(order.orderNo),
    });
  },
  goCashier() {
    const order = this.data.order;
    if (!order || order.status !== 'PENDING_PAYMENT') return;
    wx.navigateTo({ url: '/pages/cashier/index?orderNo=' + encodeURIComponent(order.orderNo) });
  },
});
