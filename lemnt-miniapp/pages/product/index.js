const { registerPage } = require('../../services/theme');
const { createProductInteractionClient } = require('../../services/productInteractions');
const config = require('../../config');
const { createStoreClient, id } = require('../../services/storefront');
const { createTradeClient } = require('../../services/trade');
const { createCartAddition } = require('../../services/cartAddition');
const { createBrokerageClient } = require('../../services/brokerage');
registerPage({
  data: {
    ready: config.memberApiReady,
    loading: false,
    error: '',
    success: '',
    product: null,
    skuIndex: 0,
    skuSheet: false,
    selected: null,
    quantity: '1',
    pending: null,
    loggedIn: false,
    favorite: false,
    favoriteKnown: false,
    interactionError: '',
    commission: null,
    commissionLoading: false,
    commissionError: '',
  },
  onLoad(options) {
    const request = (o) =>
      new Promise((resolve, reject) =>
        wx.request({
          ...o,
          success: resolve,
          fail: () => reject(Error('网络结果未确认，请保留原请求重试')),
        }),
      );
    this.member = () => getApp().globalData.memberSession?.memberId;
    this.store = createStoreClient({
      request,
      baseUrl: config.apiBaseUrl,
      ready: config.memberApiReady,
      getMemberToken: () => getApp().globalData.memberSession?.accessToken,
    });
    this.interactions = createProductInteractionClient({
      request,
      baseUrl: config.apiBaseUrl,
      ready: config.memberApiReady,
      getMemberToken: () => getApp().globalData.memberSession?.accessToken,
    });
    this.brokerage = createBrokerageClient({
      request,
      baseUrl: config.apiBaseUrl,
      ready: config.memberApiReady,
      getMemberToken: () => getApp().globalData.memberSession?.accessToken,
    });
    const client = createTradeClient({
      request,
      baseUrl: config.apiBaseUrl,
      ready: config.memberApiReady,
      getMemberToken: () => getApp().globalData.memberSession?.accessToken,
    });
    this.flow = createCartAddition({
      client,
      currentMember: this.member,
      storage: {
        get: (k) => wx.getStorageSync(k),
        set: (k, v) => wx.setStorageSync(k, v),
        remove: (k) => wx.removeStorageSync(k),
      },
    });
    try {
      this.productId = id(options.id);
    } catch (e) {
      this.setData({ error: e.message });
      return;
    }
    if (this.data.ready) return this.reload();
  },
  async onShow() {
    this.setData({
      loggedIn: !!getApp().globalData.memberSession,
      favoriteKnown: false,
      favorite: false,
      interactionError: '',
      commission: null,
      commissionError: '',
      pending: null,
      success: '',
      error: this.productId ? '' : this.data.error,
    });
    try {
      this.setData({ pending: this.member() ? this.flow.pending() : null });
      if (this.member() && this.productId) {
        if (this.data.product) {
          try {
            await this.interactions.recordBrowse(this.productId);
          } catch (e) {
            this.setData({ interactionError: e.message });
          }
        }
        await this.syncFavorite();
      }
    } catch (e) {
      this.setData({ error: e.message });
    }
  },
  async reload() {
    if (this.data.loading || !this.productId) return;
    this.setData({ loading: true, error: '', commission: null, commissionError: '' });
    try {
      const product = await this.store.product(this.productId);
      // 默认规格缺货时优先选其他有货规格，全部缺货时保留商品展示。
      const preferred = product.skus.findIndex((sku) => sku.defaultSelected);
      const available = product.skus.findIndex((sku) => sku.stock > 0);
      const index =
        preferred >= 0 && product.skus[preferred].stock > 0
          ? preferred
          : available >= 0
            ? available
            : Math.max(0, preferred);
      this.setData({
        product,
        detailHtml: /<[a-z][^>]*>/i.test(product.description || '')
          ? product.description.replace(/<img\b/gi, '<img style="max-width:100%;height:auto"')
          : '',
        skuIndex: index,
        selected: product.skus[index] || null,
        quantity: '1',
      });
      if (this.member()) {
        try {
          await this.syncFavorite();
        } catch (e) {
          this.setData({ interactionError: '商品已加载，足迹或收藏状态未确认：' + e.message });
        }
      }
    } catch (e) {
      this.setData({ product: null, selected: null, error: e.message || '商品不可见或已下架' });
    } finally {
      this.setData({ loading: false });
    }
  },
  openSku() {
    if (!this.data.loading && !this.data.pending && this.data.selected)
      this.setData({ skuSheet: true });
  },
  closeSku() {
    if (!this.data.loading) this.setData({ skuSheet: false });
  },
  selectSku(event) {
    const index = Number(event.currentTarget.dataset.index);
    if (!Number.isInteger(index) || !this.data.product?.skus[index]?.stock) return;
    return this.sku({ detail: { value: index } });
  },
  changeQuantity(event) {
    const delta = Number(event.currentTarget.dataset.delta);
    if (this.data.loading || this.data.pending || ![-1, 1].includes(delta)) return;
    const current = Number(this.data.quantity);
    if (!Number.isSafeInteger(current)) return;
    const value = current + delta;
    if (value < 1 || value > 999 || value > this.data.selected?.stock) return;
    this.setData({ quantity: String(value) });
  },
  async confirmSku() {
    if (this.data.loading) return;
    await this.add();
    if (this.data.success && !this.data.pending) this.setData({ skuSheet: false });
  },
  sku(e) {
    if (this.data.loading || this.data.pending) return;
    const index = Number(e.detail.value);
    this.setData({
      skuIndex: index,
      selected: this.data.product?.skus[index] || null,
      quantity: '1',
    });
  },
  quantity(e) {
    if (!this.data.loading && !this.data.pending) this.setData({ quantity: e.detail.value });
  },
  async add() {
    if (this.data.loading) return;
    this.setData({ loading: true, error: '', success: '' });
    const member = this.member();
    try {
      const pending = this.flow.pending();
      if (!pending) {
        if (!this.data.product?.purchaseEnabled) throw Error('商品暂不可购买，请刷新商品信息');
        if (!this.data.selected || this.data.selected.stock < 1) throw Error('请选择有货规格');
        if (
          !/^[1-9]\d{0,2}$/.test(this.data.quantity) ||
          Number(this.data.quantity) > this.data.selected.stock
        )
          throw Error('数量须为1至999且不能超过当前库存');
      }
      const result = await this.flow.submit({
        productId: this.data.selected?.id,
        quantity: Number(this.data.quantity),
      });
      if (this.member() !== member) throw Error('会员已切换，原请求已保留');
      this.setData({
        pending: null,
        success: '加购已确认，购物车数量设为' + result.quantity + '件。请到购物车核验当前数量。',
      });
    } catch (e) {
      this.setData({ error: e.message || '加购未确认' });
      try {
        this.setData({ pending: this.member() ? this.flow.pending() : null });
      } catch {}
    } finally {
      this.setData({ loading: false });
    }
  },
  async syncFavorite() {
    if (!this.member() || !this.productId) return;
    try {
      const favorite = await this.interactions.isFavorite(this.productId);
      this.favoriteOwner = this.member();
      this.setData({ favorite, favoriteKnown: true });
    } catch (e) {
      this.setData({ favoriteKnown: false, interactionError: e.message });
    }
  },
  /** 预估只供当前会员查看，失败不会阻断商品浏览和加购。 */
  async estimateCommission() {
    const member = this.member();
    if (!member || !this.data.product || this.data.loading || this.data.commissionLoading) return;
    const spuId = this.productId;
    this.setData({ commissionLoading: true, commission: null, commissionError: '' });
    try {
      const commission = await this.brokerage.productCommission(spuId);
      if (this.member() === member && this.productId === spuId) this.setData({ commission });
    } catch (e) {
      if (this.member() === member) this.setData({ commissionError: e.message });
    } finally {
      this.setData({ commissionLoading: false });
    }
  },
  async favorite() {
    if (this.data.loading || !this.member()) return;
    if (!this.data.favoriteKnown || this.favoriteOwner !== this.member())
      return this.syncFavorite();
    this.setData({ loading: true, interactionError: '' });
    try {
      if (this.data.favorite) await this.interactions.cancelFavorite(this.productId);
      else await this.interactions.favorite(this.productId);
    } catch (e) {
      this.setData({ interactionError: e.message });
    } finally {
      await this.syncFavorite();
      this.setData({ loading: false });
    }
  },
  comments() {
    if (this.productId)
      wx.navigateTo({ url: '/pages/comments/index?spuId=' + encodeURIComponent(this.productId) });
  },
  login() {
    wx.navigateTo({ url: '/pages/member-login/index' });
  },
});
