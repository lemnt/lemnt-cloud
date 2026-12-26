const config = require('../../config');
const { decodePaymentStatus } = require('../../services/paymentStatus');
const { decodeWallet } = require('../../services/storefront');
const { couponId, ownedCoupons } = require('../../services/coupons');
const { createMemberClient } = require('../../services/member');
const { createTradeClient } = require('../../services/trade');
const { createCheckoutFlow } = require('../../services/checkoutFlow');
const { cartSummary, cartPresentation } = require('../../services/cartPresentation');
const { createPickUpClient } = require('../../services/pickup');
function createPage(screen = 'cart') {
  return {
    data: {
      screen,
      ready: config.memberApiReady,
      loggedIn: false,
      cartLoaded: false,
      managing: false,
      loading: false,
      error: '',
      rows: [],
      selectedCount: 0,
      cartSubtotal: null,
      allSelected: false,
      quote: null,
      receipt: null,
      payment: null,
      pending: false,
      coupons: [],
      selectedCoupon: null,
      pointStatus: false,
      addresses: [],
      selectedAddress: null,
      deliveryType: 1,
      pickUpStores: [],
      pickUpStoreIndex: 0,
      pickUpStoreId: null,
    },
    onLoad() {
      const session = () => getApp().globalData.memberSession;
      this.client = createTradeClient({
        request: (options) =>
          new Promise((resolve, reject) =>
            wx.request({ ...options, success: resolve, fail: reject }),
          ),
        baseUrl: config.apiBaseUrl,
        ready: config.memberApiReady,
        getMemberToken: () => session()?.accessToken,
      });
      this.pickupClient = createPickUpClient({
        request: (options) =>
          new Promise((resolve, reject) =>
            wx.request({ ...options, success: resolve, fail: reject }),
          ),
        baseUrl: config.apiBaseUrl,
        ready: config.memberApiReady,
        getMemberToken: () => session()?.accessToken,
      });
      this.memberClient = createMemberClient({
        request: (options) =>
          new Promise((resolve, reject) =>
            wx.request({ ...options, success: resolve, fail: reject }),
          ),
        baseUrl: config.apiBaseUrl,
        ready: config.memberApiReady,
        getSession: session,
        setSession: (value) => {
          getApp().globalData.memberSession = value;
        },
      });
      this.flow = createCheckoutFlow({
        client: this.client,
        currentMember: () => session()?.memberId,
        storage: {
          get: (key) => wx.getStorageSync(key),
          set: (key, value) => wx.setStorageSync(key, value),
          remove: (key) => wx.removeStorageSync(key),
        },
        newRequestNo: () =>
          'MINI-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
      });
    },
    onShow() {
      const session = getApp().globalData.memberSession;
      this.setData({
        loggedIn: !!session?.memberId,
        cartLoaded: false,
        managing: false,
        rows: [],
        selectedCount: 0,
        cartSubtotal: null,
        quote: null,
        receipt: null,
        payment: null,
        pending: false,
        coupons: [],
        selectedCoupon: null,
        pointStatus: false,
        addresses: [],
        selectedAddress: null,
        deliveryType: 1,
        pickUpStores: [],
        pickUpStoreIndex: 0,
        pickUpStoreId: null,
      });
      this.quoteInput = null;
      this.rowsMember = null;
      this.quoteMember = null;
      this.receiptMember = null;
      try {
        this.setData({ pending: !!(this.flow && this.flow.pending()) });
      } catch (error) {
        this.setData({ error: error.message || '未确认结算读取失败，请保留记录并重试' });
        return;
      }
      if (this.data.ready && session?.memberId && this.flow)
        return this.initialize(session.memberId);
    },
    async initialize(member) {
      await this.loadCart();
      if (
        this.data.screen !== 'checkout' ||
        this.data.pending ||
        this.rowsMember !== member ||
        this.data.error
      )
        return;
      await this.loadAddresses();
      if (this.data.error || getApp().globalData.memberSession?.memberId !== member) return;
      await this.loadCoupons();
      const saved = this.checkoutPreference;
      if (saved && saved.memberId === member && this.rowsMember === member && !this.data.error) {
        if (saved.addressId && this.data.addresses.some((row) => row.id === saved.addressId)) {
          this.setData({ selectedAddress: saved.addressId });
        }
        if (
          saved.couponId &&
          this.data.coupons.some((row) => row.id === saved.couponId && row.status === 'AVAILABLE')
        ) {
          this.setData({ selectedCoupon: saved.couponId });
        }
        this.setData({ pointStatus: saved.pointStatus });
        if (saved.deliveryType === 2) {
          await this.chooseDelivery({ detail: { value: true } });
          const index = this.data.pickUpStores.findIndex((row) => row.id === saved.pickUpStoreId);
          if (index >= 0) this.choosePickUpStore({ detail: { value: index } });
        }
      }
    },
    login() {
      wx.navigateTo({ url: '/pages/member-login/index' });
    },
    openCheckout() {
      if (this.data.loading || !this.data.ready) return;
      const member = getApp().globalData.memberSession?.memberId;
      if (!member) return this.login();
      try {
        if (
          !this.flow.pending() &&
          (member !== this.rowsMember || !this.data.rows.some((r) => r.selected && r.sellable))
        )
          throw Error('请先选择可售商品');
        wx.navigateTo({ url: '/pages/checkout/index' });
      } catch (error) {
        this.setData({ error: error.message });
      }
    },
    selectAll() {
      return this.action(async (member) => {
        if (member !== this.rowsMember) throw Error('会员已切换，请重新加载');
        if (this.flow.pending()) throw Error('存在未确认结算，不能编辑购物车');
        const chosen = !this.data.allSelected;
        const rows = this.data.rows.filter((row) => row.sellable && row.selected !== chosen);
        this.quoteInput = null;
        this.setData({ quote: null });
        try {
          for (const row of rows) {
            if (member !== getApp().globalData.memberSession?.memberId) throw Error('会员已切换');
            await this.client.saveCart(row.productId, { quantity: row.quantity, selected: chosen });
          }
        } catch (error) {
          if (member === getApp().globalData.memberSession?.memberId) {
            try {
              await this.readCart(member);
            } catch {
              this.setData({ cartLoaded: false });
            }
          }
          throw Error('批量选择未完全确认，请刷新核验：' + error.message);
        }
        await this.readCart(member);
      });
    },
    openProduct(event) {
      const id = event.currentTarget.dataset.id;
      const product = this.data.rows.find((row) => row.spuId === id);
      if (product && id && typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id))
        wx.navigateTo({ url: '/pages/product/index?id=' + encodeURIComponent(id) });
    },
    toggleManage() {
      if (!this.data.loading && !this.data.pending) this.setData({ managing: !this.data.managing });
    },
    chooseDeliveryType(event) {
      return this.chooseDelivery({
        detail: { value: Number(event.currentTarget.dataset.type) === 2 },
      });
    },
    async action(run) {
      if (this.data.loading) return;
      this.setData({ loading: true, error: '' });
      const member = getApp().globalData.memberSession?.memberId;
      try {
        await run(member);
      } catch (error) {
        if (member !== getApp().globalData.memberSession?.memberId) {
          this.setData({
            rows: [],
            loggedIn: false,
            cartLoaded: false,
            selectedCount: 0,
            cartSubtotal: null,
            quote: null,
            receipt: null,
            payment: null,
            pending: false,
            coupons: [],
            selectedCoupon: null,
            pointStatus: false,
            addresses: [],
            selectedAddress: null,
            deliveryType: 1,
            pickUpStores: [],
            pickUpStoreIndex: 0,
            pickUpStoreId: null,
          });
          this.quoteInput = null;
          this.rowsMember = null;
          this.quoteMember = null;
          this.receiptMember = null;
        }
        this.setData({ error: error.message || '请求失败，请重试' });
      } finally {
        this.setData({ loading: false });
      }
    },
    loadCart() {
      return this.action((member) => this.readCart(member));
    },
    async readCart(member) {
      const rows = await this.client.cart();
      if (member !== getApp().globalData.memberSession?.memberId)
        throw new Error('会员已切换，请重新加载');
      if (!Array.isArray(rows)) throw new Error('购物车响应格式不合法');
      const normalized = rows.map((row) => {
        const id =
          typeof row.productId === 'number' && Number.isSafeInteger(row.productId)
            ? String(row.productId)
            : row.productId;
        if (
          typeof id !== 'string' ||
          !/^[1-9]\d{0,18}$/.test(id) ||
          typeof row.selected !== 'boolean' ||
          !Number.isInteger(row.quantity) ||
          row.quantity < 1
        )
          throw new Error('购物车响应格式不合法');
        return { ...row, ...cartPresentation(row), productId: id };
      });
      this.rowsMember = member;
      this.setData({
        rows: normalized,
        cartLoaded: true,
        quote: null,
        pending: !!this.flow.pending(),
        ...cartSummary(normalized),
        allSelected:
          normalized.some((row) => row.sellable) &&
          normalized.filter((row) => row.sellable).every((row) => row.selected),
      });
    },
    preview() {
      return this.action(async (member) => {
        if (member !== this.rowsMember) throw new Error('会员已切换，请重新加载购物车');
        if (this.flow.pending()) throw new Error('存在未确认的提交，请先重试原请求');
        this.quoteInput = null;
        this.setData({ quote: null });
        const productIds = this.data.rows
          .filter((row) => row.selected && row.sellable)
          .map((row) => row.productId);
        if (!productIds.length) throw new Error('购物车中没有已选且可售的商品');
        const selectedCoupon = this.data.selectedCoupon;
        if (
          selectedCoupon &&
          (this.couponsMember !== member ||
            !this.data.coupons.some((c) => c.id === selectedCoupon && c.status === 'AVAILABLE'))
        )
          throw new Error('请重新加载并选择本人优惠券');
        const pickUp = this.data.deliveryType === 2;
        if (
          !pickUp &&
          (this.addressMember !== member ||
            !this.data.addresses.some((row) => row.id === this.data.selectedAddress))
        )
          throw new Error('请选择当前会员的收货地址');
        if (pickUp && !this.data.pickUpStoreId) throw new Error('请选择自提门店');
        const request = pickUp
          ? {
              productIds,
              deliveryType: 2,
              pickUpStoreId: this.data.pickUpStoreId,
              pointStatus: this.data.pointStatus,
              ...(selectedCoupon ? { couponId: selectedCoupon } : {}),
            }
          : {
              productIds,
              addressId: this.data.selectedAddress,
              pointStatus: this.data.pointStatus,
              ...(selectedCoupon ? { couponId: selectedCoupon } : {}),
            };
        const quote = await this.client.quote(request);
        if (member !== getApp().globalData.memberSession?.memberId)
          throw new Error('会员已切换，请重新加载');
        if (
          !quote ||
          typeof quote.settlementId !== 'string' ||
          !/^[a-f0-9-]{36}$/.test(quote.settlementId) ||
          ['originalAmount', 'discountAmount', 'payableAmount'].some(
            (key) => typeof quote[key] !== 'string' || !/^\d+\.\d{2}$/.test(quote[key]),
          )
        )
          throw new Error('报价响应不合法');
        if ((quote.couponId == null ? null : couponId(quote.couponId)) !== selectedCoupon)
          throw new Error('报价优惠券与所选不一致');
        if (
          !quote.delivery ||
          (pickUp
            ? quote.delivery.deliveryType !== 2 ||
              String(quote.delivery.pickUpStoreId) !== String(this.data.pickUpStoreId) ||
              quote.delivery.deliveryPrice !== '0.00'
            : String(quote.delivery.addressId) !== this.data.selectedAddress ||
              quote.delivery.deliveryType !== 1) ||
          typeof quote.delivery.deliveryPrice !== 'string' ||
          !/^\d+\.\d{2}$/.test(quote.delivery.deliveryPrice)
        )
          throw new Error('报价配送方式、地址或运费不一致，请重新预览');
        this.quoteMember = member;
        this.quoteInput = { settlementId: quote.settlementId };
        this.setData({ quote });
      });
    },
    submit() {
      return this.action(async (member) => {
        const pending = this.flow.pending();
        if (!pending && member !== this.quoteMember) throw new Error('会员已切换，请重新预览');
        if (!pending && (!this.data.quote || /^0+\.00$/.test(this.data.quote.payableAmount)))
          throw new Error('请先取得有效报价；暂不支持零元下单');
        try {
          const receipt = await this.flow.submit(this.quoteInput);
          this.receiptMember = member;
          this.setData({ receipt, payment: null, pending: false, quote: null });
          this.quoteInput = null;
        } catch (error) {
          this.setData({ pending: !!this.flow.pending() });
          throw error;
        }
      });
    },
    chooseDelivery(event) {
      return this.action(async () => {
        if (this.flow.pending()) throw new Error('存在未确认结算，不能切换配送方式');
        const type = event.detail.value ? 2 : 1;
        this.quoteInput = null;
        this.setData({ deliveryType: type, quote: null });
        if (type === 2 && !this.data.pickUpStores.length) {
          const stores = await this.pickupClient.stores();
          const index = stores.length ? 0 : -1;
          this.setData({
            pickUpStores: stores,
            pickUpStoreIndex: Math.max(index, 0),
            pickUpStoreId: index >= 0 ? stores[0].id : null,
          });
        }
      });
    },
    choosePickUpStore(event) {
      if (this.data.loading || this.data.pending) return;
      const index = Number(event.detail.value);
      const store = this.data.pickUpStores[index];
      if (!store) return;
      this.quoteInput = null;
      this.setData({ pickUpStoreIndex: index, pickUpStoreId: store.id, quote: null });
    },
    loadAddresses() {
      return this.action(async (member) => {
        if (this.flow.pending()) throw new Error('存在未确认结算，不能更换地址');
        const addresses = await this.memberClient.addresses();
        if (member !== getApp().globalData.memberSession?.memberId)
          throw new Error('会员已切换，请重新加载');
        this.addressMember = member;
        const previous = addresses.find((row) => row.id === this.data.selectedAddress);
        const selected = previous || addresses.find((row) => row.defaultStatus) || addresses[0];
        this.quoteInput = null;
        this.setData({ addresses, selectedAddress: selected ? selected.id : null, quote: null });
      });
    },
    chooseAddress(event) {
      return this.action(async (member) => {
        if (this.flow.pending()) throw new Error('存在未确认结算，不能更换地址');
        const id = event.currentTarget.dataset.id;
        if (this.addressMember !== member || !this.data.addresses.some((row) => row.id === id))
          throw new Error('地址不属于当前会员，请刷新');
        this.quoteInput = null;
        this.setData({ selectedAddress: id, quote: null });
      });
    },
    manageAddresses() {
      wx.navigateTo({ url: '/pages/member-addresses/index' });
    },
    choosePoints(event) {
      return this.action(async () => {
        if (this.flow.pending()) throw new Error('存在未确认结算，不能修改积分选择');
        this.quoteInput = null;
        this.setData({ pointStatus: !!event.detail.value, quote: null });
      });
    },
    changeCart(event) {
      return this.action(async (member) => {
        if (member !== this.rowsMember) throw new Error('会员已切换，请重新加载');
        if (this.flow.pending()) throw new Error('存在未确认结算，不能编辑购物车');
        const row = this.data.rows.find(
          (item) => item.productId === event.currentTarget.dataset.id,
        );
        if (!row) throw new Error('商品已变更，请刷新');
        const kind = event.currentTarget.dataset.kind;
        const quantity = row.quantity + (kind === 'plus' ? 1 : kind === 'minus' ? -1 : 0);
        if (!['plus', 'minus', 'select'].includes(kind) || quantity < 1 || quantity > 999)
          throw new Error('数量须在1至999之间');
        this.quoteInput = null;
        this.setData({ quote: null });
        await this.client.saveCart(row.productId, {
          quantity,
          selected: kind === 'select' ? !row.selected : row.selected,
        });
        if (member !== getApp().globalData.memberSession?.memberId)
          throw new Error('会员已切换，请重新加载');
        await this.readCart(member);
      });
    },
    deleteCart(event) {
      return this.action(async (member) => {
        if (member !== this.rowsMember) throw new Error('会员已切换，请重新加载');
        if (this.flow.pending()) throw new Error('存在未确认结算，不能删除购物车商品');
        const id = event.currentTarget.dataset.id;
        if (!this.data.rows.some((row) => row.productId === id))
          throw new Error('商品不存在，请刷新');
        const result = await new Promise((resolve, reject) =>
          wx.showModal({
            title: '删除商品',
            content: '确认从购物车删除此商品？',
            success: resolve,
            fail: reject,
          }),
        );
        if (!result.confirm) return;
        if (member !== getApp().globalData.memberSession?.memberId)
          throw new Error('会员已切换，请重新加载');
        this.quoteInput = null;
        this.setData({ quote: null });
        if (!(await this.client.deleteCart(id))) throw new Error('商品未删除，请刷新核验');
        await this.readCart(member);
      });
    },
    refreshOrder() {
      return this.action(async (member) => {
        if (!this.data.receipt || member !== this.receiptMember)
          throw new Error('请先查询本人订单');
        const no = this.data.receipt.orderNo;
        const result = await this.client.order(no);
        if (member !== getApp().globalData.memberSession?.memberId)
          throw new Error('会员已切换，请重新加载');
        if (
          !result ||
          result.orderNo !== no ||
          ![
            'RESERVING',
            'PENDING_PAYMENT',
            'PAID',
            'SHIPPED',
            'COMPLETED',
            'CLOSED',
            'REFUNDED',
          ].includes(result.status) ||
          typeof result.payableAmount !== 'string' ||
          !/^\d+\.\d{2}$/.test(result.payableAmount)
        )
          throw new Error('订单响应不合法');
        this.setData({ receipt: result, payment: null });
      });
    },
    cancelOrder() {
      return this.operateOrder('cancel');
    },
    receiveOrder() {
      return this.operateOrder('receive');
    },
    operateOrder(kind) {
      return this.action(async (member) => {
        const receipt = this.data.receipt;
        if (!receipt || member !== this.receiptMember) throw new Error('请先查询本人订单');
        const cancel = kind === 'cancel';
        if (
          cancel
            ? !['RESERVING', 'PENDING_PAYMENT'].includes(receipt.status)
            : receipt.status !== 'SHIPPED'
        )
          throw new Error('订单状态不允许此操作，请刷新核验');
        const confirmation = await new Promise((resolve, reject) =>
          wx.showModal({
            title: cancel ? '取消订单' : '确认收货',
            content: cancel ? '确认取消该未支付订单？' : '确认已收到商品？',
            success: resolve,
            fail: reject,
          }),
        );
        if (!confirmation.confirm) return;
        if (member !== getApp().globalData.memberSession?.memberId)
          throw new Error('会员已切换，请重新加载');
        const result = cancel
          ? await this.client.cancelOrder(receipt.orderNo)
          : await this.client.receiveOrder(receipt.orderNo);
        if (member !== getApp().globalData.memberSession?.memberId)
          throw new Error('会员已切换，请重新加载');
        if (result !== true) throw new Error('操作未确认，请先刷新订单核验');
        this.setData({
          receipt: { ...receipt, status: cancel ? 'CLOSED' : 'COMPLETED' },
          payment: null,
        });
        try {
          const current = await this.client.order(receipt.orderNo);
          if (member !== getApp().globalData.memberSession?.memberId)
            throw new Error('会员已切换，请重新加载');
          if (
            !current ||
            current.orderNo !== receipt.orderNo ||
            current.status !== (cancel ? 'CLOSED' : 'COMPLETED')
          )
            throw new Error('订单结果不一致');
          this.setData({ receipt: current });
        } catch (error) {
          if (member !== getApp().globalData.memberSession?.memberId) throw error;
          this.setData({ error: '操作已确认，订单刷新失败：' + error.message });
        }
      });
    },
    goCashier() {
      const receipt = this.data.receipt;
      if (!receipt || receipt.status !== 'PENDING_PAYMENT') return;
      wx.navigateTo({ url: '/pages/cashier/index?orderNo=' + encodeURIComponent(receipt.orderNo) });
    },
    refreshLocalPayment() {
      return this.action(async (member) => {
        if (!this.data.receipt || member !== this.receiptMember)
          throw new Error('请先找回本人订单');
        const no = this.data.receipt.orderNo;
        this.setData({ payment: null });
        const raw = await this.client.paymentStatus(no);
        if (member !== getApp().globalData.memberSession?.memberId)
          throw new Error('会员已切换，请重新加载');
        this.setData({ payment: decodePaymentStatus(raw, no) });
      });
    },
    loadCoupons() {
      return this.action(async (member) => {
        if (this.flow.pending()) throw new Error('存在未确认结算，不能更换优惠券');
        this.quoteInput = null;
        this.couponsMember = null;
        this.setData({
          coupons: [],
          selectedCoupon: null,
          quote: null,
        });
        const rows = await this.client.coupons();
        if (member !== getApp().globalData.memberSession?.memberId)
          throw new Error('会员已切换，请重新加载');
        const coupons = ownedCoupons(rows, member);
        // 名称、门槛等从本人真实券包快照补充；始终以持券接口校验归属，报价仍校验资格。
        if (typeof this.client.couponWallet === 'function' && coupons.length) {
          try {
            const display = new Map();
            for (let page = 1; page <= 5; page++) {
              if (member !== getApp().globalData.memberSession?.memberId) throw Error('会员已切换');
              const result = decodeWallet(await this.client.couponWallet(page));
              for (const row of result.records) display.set(row.couponId, row);
              if (page * 20 >= result.total || coupons.every((row) => display.has(row.id))) break;
            }
            for (const row of coupons) {
              const detail = display.get(row.id);
              if (detail && detail.templateId === row.templateId && detail.status === row.status) {
                Object.assign(row, {
                  name: detail.name,
                  threshold: detail.threshold,
                  rule: detail.rule,
                  validUntil: detail.validUntil,
                });
              }
            }
          } catch {
            // 钱包展示补充失败时仍可展示真实持券编号，不编造规则。
          }
        }
        if (member !== getApp().globalData.memberSession?.memberId)
          throw Error('会员已切换，请重新加载');
        this.couponsMember = member;
        this.setData({ coupons });
      });
    },
    openCouponSheet() {
      if (!this.data.loading && !this.data.pending && !this.data.receipt)
        this.setData({ couponSheet: true });
    },
    closeCouponSheet() {
      this.setData({ couponSheet: false });
    },
    chooseCoupon(event) {
      return this.action(async (member) => {
        if (this.flow.pending()) throw new Error('存在未确认结算，不能更换优惠券');
        const value = event.currentTarget.dataset.id;
        const id = value === '' ? null : couponId(value);
        if (
          id &&
          (this.couponsMember !== member ||
            !this.data.coupons.some((c) => c.id === id && c.status === 'AVAILABLE'))
        )
          throw new Error('优惠券不可选择，请刷新');
        this.quoteInput = null;
        this.setData({ selectedCoupon: id, quote: null, couponSheet: false });
      });
    },
    recoverPending() {
      return this.action(async (member) => {
        const receipt = await this.flow.recover();
        this.receiptMember = member;
        this.quoteInput = null;
        this.setData({ receipt, payment: null, pending: !!this.flow.pending(), quote: null });
      });
    },
    abandonPending() {
      return this.action(async (member) => {
        const confirm = await new Promise((resolve, reject) =>
          wx.showModal({
            title: '终止未完成提单',
            content:
              '尚未生成订单时阻止后续提单；若订单已生成将找回原订单，不会自动关闭订单。确认继续？',
            success: resolve,
            fail: reject,
          }),
        );
        if (!confirm.confirm) return;
        if (member !== getApp().globalData.memberSession?.memberId) throw new Error('会员已切换');
        const result = await this.flow.abandon(true);
        this.quoteInput = null;
        this.receiptMember = result.order ? member : null;
        this.setData({ pending: false, quote: null, receipt: result.order || null, payment: null });
      });
    },
    resetPending() {
      return this.action(async (member) => {
        const result = await new Promise((resolve, reject) =>
          wx.showModal({
            title: '仅清除本机记录',
            content:
              '请先核验原订单。清除不会取消服务端订单；重新结算可能另建订单。确认已核验，仍要清除？',
            success: resolve,
            fail: reject,
          }),
        );
        if (!result.confirm) return;
        if (member !== getApp().globalData.memberSession?.memberId) throw new Error('会员已切换');
        this.flow.discard(true);
        this.quoteInput = null;
        this.setData({ pending: !!this.flow.pending(), quote: null });
      });
    },
    onHide() {
      const member = getApp().globalData.memberSession?.memberId;
      if (
        this.data.screen === 'checkout' &&
        member &&
        this.rowsMember === member &&
        !this.data.pending
      ) {
        this.checkoutPreference = {
          memberId: member,
          addressId: this.data.selectedAddress,
          couponId: this.data.selectedCoupon,
          pointStatus: this.data.pointStatus,
          deliveryType: this.data.deliveryType,
          pickUpStoreId: this.data.pickUpStoreId,
        };
      } else this.checkoutPreference = null;
      this.setData({
        cartLoaded: false,
        couponSheet: false,
        selectedCount: 0,
        cartSubtotal: null,
        rows: [],
        coupons: [],
        selectedCoupon: null,
        pointStatus: false,
        addresses: [],
        selectedAddress: null,
        quote: null,
        receipt: null,
        payment: null,
        error: '',
      });
      this.quoteInput = null;
    },
    commentOrder() {
      if (this.data.loading || this.data.receipt?.status !== 'COMPLETED') return;
      wx.navigateTo({
        url: '/pages/order-comment/index?orderNo=' + encodeURIComponent(this.data.receipt.orderNo),
      });
    },
    comment(event) {
      if (this.data.loading || this.data.receipt?.status !== 'COMPLETED') return;
      if (!event.currentTarget.dataset.itemId) {
        this.setData({ error: '订单项信息未就绪，请刷新订单' });
        return;
      }
      if (this.receiptMember !== getApp().globalData.memberSession?.memberId) {
        this.setData({ error: '会员已切换，请先查询本人订单' });
        return;
      }
      wx.navigateTo({
        url:
          '/pages/comment-create/index?orderNo=' +
          encodeURIComponent(this.data.receipt.orderNo) +
          '&skuId=' +
          encodeURIComponent(event.currentTarget.dataset.id) +
          '&orderItemId=' +
          encodeURIComponent(event.currentTarget.dataset.itemId),
      });
    },
  };
}
module.exports = { createPage };
