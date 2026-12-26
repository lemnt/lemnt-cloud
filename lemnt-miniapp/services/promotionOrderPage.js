/** 活动提单使用会员隔离、冻结原请求编号和完整载荷，拒绝复用为另一活动/SKU/地址。 */
const rules = require('./promotionOrder');

function createPromotionOrderHelper({ type, client, memberClient }) {
  function session() {
    return getApp().globalData.memberSession;
  }
  function key(member) {
    return 'promotion.order.' + type + '.' + member;
  }
  function same(before) {
    const now = session();
    return before?.memberId === now?.memberId && before?.accessToken === now?.accessToken;
  }
  function normalized(input) {
    if (!input || typeof input !== 'object') throw Error('活动提单内容不合法');
    const common = {
      skuId: rules.id(input.skuId),
      quantity: rules.quantity(input.quantity),
      addressId: rules.id(input.addressId),
    };
    return type === 'BARGAIN'
      ? { recordId: rules.id(input.recordId), ...common }
      : {
          activityId: rules.id(input.activityId),
          ...common,
          ...(type === 'COMBINATION' && input.headId != null
            ? { headId: rules.id(input.headId) }
            : {}),
        };
  }
  function pending() {
    const member = session()?.memberId;
    if (!member) return null;
    const value = wx.getStorageSync(key(member));
    if (!value) return null;
    if (typeof value === 'string') {
      // 历史版本只保存 requestNo，无法证明原载荷；不能用新内容覆盖旧请求。
      return { legacy: true, requestNo: rules.requestNo(value) };
    }
    if (value.version !== 2 || value.memberId !== member || !value.payload)
      throw Error('原活动提单记录损坏，请保留记录并核验订单');
    return {
      version: 2,
      memberId: member,
      requestNo: rules.requestNo(value.requestNo),
      payload: normalized(value.payload),
      legacy: false,
    };
  }
  async function execute(record) {
    const before = session();
    if (!before?.memberId || before.memberId !== record.memberId) throw Error('请先完成原会员登录');
    const order = await client.order({ ...record.payload, requestNo: record.requestNo });
    if (!same(before)) throw Error('会员已切换，原请求已保留，请重新核验');
    const latest = pending();
    if (!latest || latest.legacy || latest.requestNo !== record.requestNo)
      throw Error('原请求已变化，请查询订单');
    wx.removeStorageSync(key(before.memberId));
    return order;
  }
  async function loadAddresses() {
    const before = session();
    if (!before?.memberId) return [];
    const list = await memberClient.addresses();
    if (!same(before)) throw Error('会员已切换，请重新登录');
    return list.map((address) => ({
      id: rules.id(address.id),
      label: address.name + ' ' + address.mobile + ' ' + address.detailAddress,
      defaultStatus: !!address.defaultStatus,
    }));
  }
  return {
    pending,
    loadAddresses,
    async loadAddress(selectedId) {
      const list = await loadAddresses();
      if (selectedId != null) {
        const selected = list.find((item) => item.id === selectedId);
        if (!selected) throw Error('所选地址已失效，请重新选择');
        return selected;
      }
      return list.find((item) => item.defaultStatus) || list[0] || null;
    },
    async submit(payload) {
      const member = session()?.memberId;
      if (!member) throw Error('请先完成会员登录');
      const input = normalized(payload);
      const old = pending();
      if (old?.legacy) throw Error('存在旧版未确认活动提单，请先核验原订单，不可更换载荷');
      if (old && JSON.stringify(old.payload) !== JSON.stringify(input))
        throw Error('存在未确认活动提单，请先重试原请求');
      const record = old || {
        version: 2,
        memberId: member,
        requestNo: 'MO-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
        payload: input,
      };
      if (!old) wx.setStorageSync(key(member), record);
      return execute(record);
    },
    retry() {
      const record = pending();
      if (!record || record.legacy) throw Error('暂无可安全重试的活动提单，请先查询订单');
      return execute(record);
    },
  };
}
module.exports = { createPromotionOrderHelper };
