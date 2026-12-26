const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { themeName, themeData, registerPage } = require('../services/theme');
const { cartSummary, cartPresentation } = require('../services/cartPresentation');
const { activitySelection, selectActivitySku } = require('../services/activityPresentation');
const { createPromotionOrderHelper } = require('../services/promotionOrderPage');
const { createPage: createCartPage } = require('../pages/_shared/cartPage');
const { createPage: createAddressPage } = require('../pages/_shared/addressPage');

const root = path.resolve(__dirname, '..');
function instance(definition, data = {}) {
  return {
    ...definition,
    data: { ...definition.data, ...data },
    setData(value) {
      Object.assign(this.data, value);
    },
  };
}

test('全局主题从已发布模板受控预设读取，未知样式不注入 CSS', () => {
  assert.equal(themeName({ theme: { preset: 'teal' } }), 'teal');
  assert.equal(themeName({ theme: { preset: '__proto__' } }), 'blue');
  assert.equal(themeName({ theme: { preset: 'blue;position:fixed', CSS: 'bad' } }), 'blue');
  assert.equal(themeName({}), 'blue');
  assert.match(themeData('slate').themeStyle, /--mall-primary:#465e91/);
  assert.doesNotMatch(themeData('blue;background:red').themeStyle, /background:red/);
  let def;
  global.Page = (v) => (def = v);
  registerPage({
    data: { business: 7 },
    onShow() {
      return 1;
    },
  });
  const p = instance(def);
  assert.equal(p.onShow(), 1);
  assert.equal(p.data.business, 7);
  assert.equal(p.data.themeName, 'blue');
});

test('购物车显示小计用精确十进制，不替代服务端结算金额，缺少字段显示未知', () => {
  const rows = [
    { selected: true, sellable: true, quantity: 2, unitPrice: '9007199254740993.01' },
    { selected: true, sellable: false, quantity: 5 },
    { selected: false, sellable: true, quantity: 1, unitPrice: '1.00' },
  ];
  assert.deepEqual(cartSummary(rows), { selectedCount: 2, cartSubtotal: '18014398509481986.02' });
  assert.equal(
    cartSummary([...rows, { selected: true, sellable: true, quantity: 1 }]).cartSubtotal,
    null,
  );
  assert.deepEqual(cartPresentation({ picUrl: 'javascript:alert(1)' }), {
    spuName: '',
    specLabel: '',
    picUrl: '',
  });
  assert.equal(
    cartPresentation({
      spuName: '真实商品',
      specLabel: '颜色：蓝',
      picUrl: 'https://example.test/a.png',
    }).picUrl,
    'https://example.test/a.png',
  );
});

test('购物车前往独立结算，不带价格或会员参数，未知提单可进入恢复', () => {
  const calls = [];
  global.getApp = () => ({ globalData: { memberSession: { memberId: '1', accessToken: 'a' } } });
  global.wx = { navigateTo: (v) => calls.push(v.url) };
  const p = instance(createCartPage('cart'), { ready: true, rows: [], selectedCount: 0 });
  p.rowsMember = '1';
  p.flow = { pending: () => null };
  p.openCheckout();
  assert.equal(calls.length, 0);
  p.data.rows = [{ selected: true, sellable: true, productId: '9007199254740993' }];
  p.openCheckout();
  assert.deepEqual(calls, ['/pages/checkout/index']);
  p.data.rows = [];
  p.flow.pending = () => ({ requestNo: 'REQ1' });
  p.openCheckout();
  assert.equal(calls.at(-1), '/pages/checkout/index');
});

test('结算刷新优惠券不清空本人地址或积分选择，并使旧报价失效', async () => {
  global.getApp = () => ({ globalData: { memberSession: { memberId: '1', accessToken: 'a' } } });
  const p = instance(createCartPage('checkout'), {
    addresses: [{ id: '9007199254740993' }],
    selectedAddress: '9007199254740993',
    pointStatus: true,
    quote: {},
  });
  p.flow = { pending: () => null };
  p.client = {
    coupons: async () => [{ id: '7', memberId: '1', templateId: '8', status: 'AVAILABLE' }],
  };
  await p.loadCoupons();
  assert.equal(p.data.selectedAddress, '9007199254740993');
  assert.equal(p.data.pointStatus, true);
  assert.equal(p.data.quote, null);
  assert.equal(p.data.coupons[0].id, '7');
});

test('活动规格只使用实际 SKU，不能选已售罄或未知组合', () => {
  const activity = {
    products: [
      { skuId: '1', stock: 0 },
      { skuId: '9007199254740993', stock: 3 },
      { skuId: '4', stock: 1 },
    ],
  };
  const p = instance({ data: {} }, activitySelection(activity));
  assert.equal(p.data.selectedSkuId, '9007199254740993');
  selectActivitySku(p, { currentTarget: { dataset: { id: '1' } } });
  assert.equal(p.data.selectedSkuId, '9007199254740993');
  selectActivitySku(p, { currentTarget: { dataset: { id: '4' } } });
  assert.equal(p.data.selectedSkuId, '4');
  p.data.pendingOrder = { requestNo: 'R1' };
  selectActivitySku(p, { currentTarget: { dataset: { id: '9007199254740993' } } });
  assert.equal(p.data.selectedSkuId, '4');
});

function promotionSetup() {
  let member = { memberId: '1', accessToken: 'a' };
  const storage = new Map();
  let fail = true;
  const calls = [];
  global.getApp = () => ({ globalData: { memberSession: member } });
  global.wx = {
    getStorageSync: (k) => storage.get(k),
    setStorageSync: (k, v) => storage.set(k, v),
    removeStorageSync: (k) => storage.delete(k),
  };
  const helper = createPromotionOrderHelper({
    type: 'COMBINATION',
    memberClient: {
      addresses: async () => [
        { id: '3', name: '例', mobile: '123', detailAddress: '示例地址', defaultStatus: true },
      ],
    },
    client: {
      order: async (v) => {
        calls.push(v);
        if (fail) throw Error('网络未知');
        return { orderNo: 'TR1', status: 'PENDING_PAYMENT' };
      },
    },
  });
  return {
    helper,
    calls,
    storage,
    succeed: () => (fail = false),
    switch: () => (member = { memberId: '2', accessToken: 'b' }),
  };
}
const payload = {
  activityId: '9',
  skuId: '9007199254740993',
  addressId: '3',
  quantity: 1,
  headId: '10',
};
test('活动下单未知时冻结真实 SKU/团头/地址，换内容禁止复用，重试只提交原请求', async () => {
  const x = promotionSetup();
  await assert.rejects(x.helper.submit(payload), /网络未知/);
  assert.equal(x.helper.pending().payload.skuId, '9007199254740993');
  await assert.rejects(x.helper.submit({ ...payload, skuId: '7' }), /原请求/);
  assert.equal(x.calls.length, 1);
  x.succeed();
  await x.helper.retry();
  assert.deepEqual(x.calls[1], x.calls[0]);
  assert.equal(x.helper.pending(), null);
});
test('历史只有请求号的活动记录不会被新请求覆盖，切换会员不可读取原记录', async () => {
  const x = promotionSetup();
  x.storage.set('promotion.order.COMBINATION.1', 'MO-old');
  assert.equal(x.helper.pending().legacy, true);
  await assert.rejects(x.helper.submit(payload), /旧版/);
  assert.throws(() => x.helper.retry(), /暂无可安全重试/);
  assert.equal(x.calls.length, 0);
  x.switch();
  assert.equal(x.helper.pending(), null);
  assert.equal(x.storage.get('promotion.order.COMBINATION.1'), 'MO-old');
});
test('活动选择失效地址不静默换成默认收货地址', async () => {
  const x = promotionSetup();
  assert.equal((await x.helper.loadAddress()).id, '3');
  await assert.rejects(x.helper.loadAddress('99'), /已失效/);
});

test('新增和编辑地址入口独立，编辑只接受当前会员实际地址编号', () => {
  const navigations = [];
  global.wx = { navigateTo: ({ url }) => navigations.push(url) };
  const p = instance(createAddressPage('list'), { rows: [{ id: '9007199254740993' }] });
  p.openAdd();
  p.openEdit({ currentTarget: { dataset: { id: '7' } } });
  p.openEdit({ currentTarget: { dataset: { id: '9007199254740993' } } });
  assert.deepEqual(navigations, [
    '/pages/address-edit/index',
    '/pages/address-edit/index?id=9007199254740993',
  ]);
});

// Static template audit of actual registered route and included WXML, independent of WeChat developer tools.
const tagPattern = /<\/??[A-Za-z][\w-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/g;
function markup(file, handlers, visited = new Set()) {
  if (visited.has(file)) return;
  visited.add(file);
  const original = fs.readFileSync(file, 'utf8');
  const raw = original.replace(/<!--[\s\S]*?-->/g, '');
  const stack = [];
  for (const token of raw.match(tagPattern) || []) {
    const name = /^<\/?([\w-]+)/.exec(token)?.[1];
    if (!name) continue;
    if (token.startsWith('</')) {
      assert.equal(stack.pop(), name, file + ' mismatched ' + token);
    } else if (!token.endsWith('/>')) stack.push(name);
    if (name === 'include') {
      const src = /\bsrc="([^"]+)"/.exec(token)?.[1];
      assert.ok(src, file);
      markup(path.resolve(path.dirname(file), src), handlers, visited);
    }
    for (const match of token.matchAll(
      /\b(?:capture-)?(?:bind|catch):?[\w-]+="([A-Za-z_$][\w$]*)"/g,
    )) {
      assert.equal(typeof handlers[match[1]], 'function', file + ' missing event ' + match[1]);
    }
  }
  assert.deepEqual(stack, [], file + ' unclosed tags');
}
test('47 个路由全部存在、首节点主题、模板标签平衡、真实事件处理器及 includes', () => {
  const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json')));
  assert.equal(app.pages.length, 47);
  assert.equal(new Set(app.pages).size, 47);
  for (const route of app.pages) {
    const js = path.join(root, route + '.js');
    const json = path.join(root, route + '.json');
    const wxml = path.join(root, route + '.wxml');
    assert.ok(fs.existsSync(js), route);
    assert.ok(fs.existsSync(json), route);
    assert.ok(fs.existsSync(wxml), route);
    JSON.parse(fs.readFileSync(json));
    let definition;
    global.Page = (v) => (definition = v);
    delete require.cache[require.resolve(js)];
    require(js);
    assert.ok(definition, route);
    assert.match(fs.readFileSync(wxml, 'utf8'), /^<page-meta page-style="{{themeStyle}}"\/>/);
    markup(wxml, definition);
  }
  const nav = fs.readFileSync(path.join(root, 'components/mall-tabbar/index.js'), 'utf8');
  for (const route of ['store', 'category', 'index', 'member'])
    assert.match(nav, new RegExp("page: '" + route + "'"));
});
