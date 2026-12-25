const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderComponents, safeLink, goTo, loadDiy } = require('../services/diyRender');
const { createDiyClient } = require('../services/diy');

test('重复类型、重复实例 key、坏组件与多条公告隔离', async () => {
  const value = await renderComponents({
    components: [
      { id: 'TitleBar', key: 'one', property: { title: '第一块' } },
      { id: 'TitleBar', key: 'one', property: { title: '第二块' } },
      null,
      { id: 'ImageBar', property: { imgUrl: 'javascript:alert(1)' } },
      {
        id: 'NoticeBar',
        property: {
          contents: [
            { text: '一条', url: '/pages/store/index' },
            null,
            { text: '二条', url: 'javascript:alert(1)' },
          ],
        },
      },
      { id: 'Unknown', property: {} },
    ],
  });
  assert.equal(new Set(value.map((v) => v.key)).size, 6);
  assert.equal(value[0].title, '第一块');
  assert.equal(value[1].title, '第二块');
  assert.equal(value[2].type, 'unsupported');
  assert.equal(value[3].imgUrl, '');
  assert.deepEqual(
    value[4].items.map((v) => [v.text, v.url]),
    [
      ['一条', '/pages/store/index'],
      ['二条', ''],
    ],
  );
  assert.equal(value[5].type, 'unsupported');
  assert.equal((await renderComponents({ components: {} }))[0].type, 'unsupported');
});

test('装修导航只接受授权小程序路径及合法 HTTPS 链接，外链仅复制', () => {
  const calls = [];
  const wxApi = {
    navigateTo: (x) => calls.push(['nav', x.url]),
    setClipboardData: (x) => calls.push(['copy', x.data]),
  };
  for (const value of [
    'javascript:alert(1)',
    'http://example.test',
    '/pages/../index',
    '/pages/cashier/index',
    '/pages/store/index?x=%0A',
    'https://example.test@evil.test',
  ]) {
    assert.equal(safeLink(value), '');
    goTo(value, wxApi);
  }
  goTo('/pages/diy/index?id=9007199254740993', wxApi);
  goTo('https://example.test/a', wxApi);
  assert.deepEqual(calls, [
    ['nav', '/pages/diy/index?id=9007199254740993'],
    ['copy', 'https://example.test/a'],
  ]);
});

test('P2 通过所选真实 ID 读取数据，失败资源不会伪造；未登录不请求优惠券', async () => {
  const calls = [];
  const big = '9007199254740993';
  const clients = {
    store: {
      product: async (id) => {
        calls.push(['product', id]);
        if (id === '2') throw Error('下架');
        return {
          name: '商品',
          image: 'https://example.test/a.png',
          skus: [{ price: '9007199254740993.01' }, { price: '9007199254740993.00' }],
        };
      },
      categories: async (ids) => {
        calls.push(['category', ids]);
        return [{ id: '3', name: '分类' }];
      },
    },
    seckill: {
      activity: async (id) => {
        calls.push(['seckill', id]);
        return { status: 0, name: '秒杀', products: [{ seckillPrice: '1.29' }] };
      },
    },
    combination: {
      activity: async (id) => {
        calls.push(['combination', id]);
        return { status: 0, name: '拼团', products: [{ combinationPrice: '2.31' }] };
      },
    },
    trade: {
      couponCenter: async () => {
        throw Error('未登录不能调用');
      },
    },
  };
  const value = await renderComponents(
    {
      components: [
        { id: 'ProductList', property: { ids: [big, '2', big, 'bad'] } },
        { id: 'ProductList', property: { ids: [big] } },
        { id: 'CategoryGrid', property: { ids: ['3'] } },
        { id: 'CouponList', property: { ids: ['4'] } },
        { id: 'SeckillList', property: { ids: ['5'] } },
        { id: 'CombinationList', property: { ids: ['6'] } },
      ],
    },
    clients,
  );
  assert.equal(value[0].rows[0].id, big);
  assert.equal(value[0].rows[0].detail, '¥9007199254740993.00 起');
  assert.match(value[0].message, /不可用/);
  assert.equal(calls.filter((c) => c[0] === 'product' && c[1] === big).length, 1);
  assert.equal(value[2].rows[0].url, '/pages/store/index?categoryId=3');
  assert.match(value[3].message, /登录/);
  assert.equal(value[4].rows[0].url, '/pages/seckill-detail/index?id=5');
  assert.equal(value[5].rows[0].detail, '¥2.31 起');
});

test('自定义页请求仅使用发布页编号并校验返回 ID', async () => {
  const calls = [];
  const client = createDiyClient({
    baseUrl: 'https://example.test',
    ready: true,
    request: async (o) => {
      calls.push(o.url);
      return {
        statusCode: 200,
        data: {
          code: 200,
          data: { id: '9007199254740993', name: '专题', property: '{"components":[]}' },
        },
      };
    },
  });
  assert.equal((await client.page('9007199254740993')).id, '9007199254740993');
  assert.equal(calls[0], 'https://example.test/mall/app/diy/page/9007199254740993');
  await assert.rejects(client.page('1'), /编号不一致/);
});

test('会员切换期间装修响应不会写入新会话', async () => {
  let session = { accessToken: 'a' };
  global.getApp = () => ({ globalData: { memberSession: session } });
  let finish;
  const p = {
    data: { diyItems: [{ title: 'old' }] },
    setData(v) {
      Object.assign(this.data, v);
    },
    diyRuntime: {
      diy: {
        used: () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      },
    },
  };
  const pending = loadDiy(p, 'user');
  assert.deepEqual(p.data.diyItems, []);
  session = { accessToken: 'b' };
  finish({ user: { components: [{ id: 'TitleBar', property: { title: '旧账号' } }] } });
  await pending;
  assert.deepEqual(p.data.diyItems, []);
});

test('登录后的优惠券组件使用领券中心分页筛选真实模板，不发领券请求', async () => {
  let token = 'member';
  global.getApp = () => ({ globalData: { memberSession: { accessToken: token } } });
  const calls = [];
  const template = {
    id: '9007199254740993',
    name: '满减券',
    kind: 'FIXED',
    enabled: true,
    threshold: '10.00',
    fixedAmount: '2.00',
    totalCount: 3,
    issuedCount: 1,
    validFrom: '2026-10-25 00:00:00',
    validUntil: '2026-11-01 00:00:00',
  };
  const clients = {
    trade: {
      couponCenter: async (n) => {
        calls.push(n);
        return {
          records:
            n === 1
              ? []
              : [{ template, couponId: null, couponStatus: null, usable: false, claimable: true }],
          total: 21,
        };
      },
    },
  };
  const value = await renderComponents(
    { components: [{ id: 'CouponList', property: { ids: [template.id] } }] },
    clients,
    token,
  );
  assert.deepEqual(calls, [1, 2]);
  assert.equal(value[0].rows[0].id, template.id);
  assert.equal(value[0].rows[0].detail, '减2.00元 · 满10.00元');
  assert.equal(value[0].rows[0].url, '/pages/coupons/index');
});

function pageDefinition(name) {
  let definition;
  global.Page = (value) => {
    definition = value;
  };
  delete require.cache[require.resolve('../pages/' + name + '/index')];
  require('../pages/' + name + '/index');
  return {
    ...definition,
    data: JSON.parse(JSON.stringify(definition.data)),
    setData(v) {
      Object.assign(this.data, v);
    },
  };
}
test('原生商城与我的入口读取不同发布布局，自定义页按 query ID 而非首页读取', async () => {
  global.getApp = () => ({ globalData: { memberSession: null } });
  const template = {
    home: { components: [{ id: 'TitleBar', property: { title: '商城首页' } }] },
    user: { components: [{ id: 'TitleBar', property: { title: '我的页面' } }] },
  };
  const runtime = { diy: { used: async () => template } };
  const store = pageDefinition('store');
  store.data.ready = true;
  store.diyRuntime = runtime;
  await store.onShow();
  assert.equal(store.data.diyItems[0].title, '商城首页');
  assert.equal(typeof store.search, 'function');
  const member = pageDefinition('member');
  member.data.ready = true;
  member.diyRuntime = runtime;
  await member.onShow();
  assert.equal(member.data.diyItems[0].title, '我的页面');
  assert.equal(typeof member.login, 'function');
  const diy = pageDefinition('diy');
  diy.onLoad({ id: '9007199254740993' });
  const calls = [];
  diy.client = {
    page: async (id) => {
      calls.push(id);
      return {
        id,
        name: '专题',
        property: { components: [{ id: 'TitleBar', property: { title: '自定义页面' } }] },
      };
    },
  };
  await diy.load();
  assert.deepEqual(calls, ['9007199254740993']);
  assert.equal(diy.data.items[0].title, '自定义页面');
});
