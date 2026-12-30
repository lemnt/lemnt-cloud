const { test } = require('node:test');
const assert = require('node:assert/strict');
function page(name) {
  let def;
  global.Page = (v) => (def = v);
  delete require.cache[require.resolve('../pages/' + name + '/index')];
  require('../pages/' + name + '/index');
  let session = { memberId: '1', accessToken: 'one' };
  global.getApp = () => ({
    globalData: {
      get memberSession() {
        return session;
      },
    },
  });
  const p = {
    ...def,
    data: JSON.parse(JSON.stringify(def.data)),
    setData(v) {
      Object.assign(this.data, v);
    },
  };
  return { p, switch: () => (session = { memberId: '2', accessToken: 'two' }) };
}
test('商品页的缺货规格不能加购，新请求数量必须合法', async () => {
  const { p } = page('product');
  let calls = 0;
  p.member = () => '1';
  p.flow = { pending: () => null, submit: async () => calls++ };
  p.data.product = { purchaseEnabled: true };
  p.data.selected = { id: '7', stock: 0 };
  await p.add();
  assert.equal(calls, 0);
  p.data.selected.stock = 4;
  p.data.quantity = '5';
  await p.add();
  assert.equal(calls, 0);
  assert.match(p.data.error, /超过/);
});
test('商品佣金结果仅展示给发起请求的会员', async () => {
  const { p, switch: switchMember } = page('product');
  p.member = () => getApp().globalData.memberSession?.memberId;
  p.productId = '8';
  p.data.product = { id: '8' };
  let finish;
  p.brokerage = { productCommission: async () => new Promise((resolve) => (finish = resolve)) };
  const pending = p.estimateCommission();
  switchMember();
  finish({ enabled: true, min: '0.00', max: '3.25' });
  await pending;
  assert.equal(p.data.commission, null);
  p.brokerage = { productCommission: async () => ({ enabled: true, min: '0.00', max: '3.25' }) };
  await p.estimateCommission();
  assert.equal(p.data.commission.max, '3.25');
});
test('原加购重试不被当前页面缺货或改价阻挡', async () => {
  const { p } = page('product');
  p.member = () => '1';
  p.flow = {
    pending: () => ({ productId: '7', quantity: 2 }),
    submit: async () => ({ addedQuantity: 2 }),
  };
  p.data.selected = null;
  await p.add();
  assert.match(p.data.success, /加购已确认/);
});
test('领券确认后刷新失败仍明确已领取，不重复提示失败', async () => {
  const { p } = page('coupons');
  p.data.rows = [{ id: '3', claimable: true }];
  p.client = {
    claimCoupon: async () => ({ id: 5, templateId: 3, memberId: 1, status: 'AVAILABLE' }),
    couponCenter: async () => {
      throw Error('network');
    },
  };
  await p.claim({ currentTarget: { dataset: { id: '3' } } });
  assert.match(p.data.success, /已确认/);
  assert.match(p.data.error, /刷新失败/);
  assert.equal(p.data.rows[0].claimable, false);
});
test('优惠券读取期间换号时清空旧会员券列表', async () => {
  const x = page('coupons');
  x.p.client = {
    couponCenter: async () => {
      x.switch();
      return { records: [], total: 0 };
    },
  };
  await x.p.reload();
  assert.deepEqual(x.p.data.rows, []);
});
test('商品查询失败清空旧列表，不显示原搜索结果', async () => {
  const { p } = page('store');
  p.data.rows = [{ id: 'old' }];
  p.data.categories = [
    { id: null, name: '全部' },
    { id: '2', name: 'one' },
  ];
  p.client = {
    products: async () => {
      throw Error('network');
    },
  };
  await p.search();
  assert.deepEqual(p.data.rows, []);
  assert.match(p.data.error, /network/);
});

test('收藏请求结果未知时先核验当前状态，不假定写入成功', async () => {
  const { p } = page('product');
  p.member = () => '1';
  p.productId = '7';
  p.favoriteOwner = '1';
  p.data.favoriteKnown = true;
  p.data.favorite = false;
  let probes = 0;
  p.interactions = {
    favorite: async () => {
      throw Error('network unknown');
    },
    isFavorite: async () => {
      probes++;
      return true;
    },
  };
  await p.favorite();
  assert.equal(probes, 1);
  assert.equal(p.data.favorite, true);
  assert.equal(p.data.favoriteKnown, true);
  assert.match(p.data.interactionError, /unknown/);
  assert.equal(p.data.loading, false);
});
test('换号后不能用原会员收藏状态发取消请求', async () => {
  const { p } = page('product');
  p.member = () => '2';
  p.productId = '7';
  p.favoriteOwner = '1';
  p.data.favoriteKnown = true;
  p.data.favorite = true;
  let writes = 0;
  p.interactions = { cancelFavorite: async () => writes++, isFavorite: async () => false };
  await p.favorite();
  assert.equal(writes, 0);
  assert.equal(p.data.favorite, false);
});
test('收藏和足迹列表读取失败均清空旧会员记录', async () => {
  for (const name of ['favorites', 'browse-history']) {
    const { p } = page(name);
    p.data.rows = [{ id: 'old' }];
    p.client = {
      favorites: async () => {
        throw Error('network');
      },
      history: async () => {
        throw Error('network');
      },
    };
    await p.load();
    assert.deepEqual(p.data.rows, []);
    assert.equal(p.data.total, 0);
    assert.match(p.data.error, /network/);
  }
});

test('游客浏览后登录返回商品页会用受保护接口记录足迹', async () => {
  const { p } = page('product');
  p.member = () => '1';
  p.productId = '7';
  p.data.product = { id: '7' };
  p.flow = { pending: () => null };
  let visits = 0;
  p.interactions = {
    recordBrowse: async (id) => {
      assert.equal(id, '7');
      visits++;
    },
    isFavorite: async () => false,
  };
  await p.onShow();
  assert.equal(visits, 1);
  assert.equal(p.data.favoriteKnown, true);
});

test('收藏批量取消逐项处理，部分失败后刷新列表并保留未确认说明', async () => {
  const { p } = page('favorites');
  p.data.selected = ['7', '8'];
  const calls = [];
  p.client = {
    cancelFavorite: async (id) => {
      calls.push(id);
      if (id === '8') throw Error('network');
    },
    favorites: async () => ({ records: [{ id: '2', spuId: '8' }], total: 1 }),
  };
  await p.removeSelected();
  assert.deepEqual(calls, ['7', '8']);
  assert.match(p.data.error, /未确认/);
  assert.equal(p.data.rows[0].spuId, '8');
  assert.deepEqual(p.data.selected, []);
});
test('足迹批量删除只发送所选商品并重新核验分页', async () => {
  const { p } = page('browse-history');
  p.data.rows = [
    { id: '1', spuId: '7' },
    { id: '2', spuId: '8' },
  ];
  p.selectAll();
  assert.deepEqual(p.data.selected, ['7', '8']);
  let ids;
  p.client = {
    deleteHistory: async (value) => (ids = value),
    history: async () => ({ records: [], total: 0 }),
  };
  await p.removeSelected();
  assert.deepEqual(ids, ['7', '8']);
  assert.deepEqual(p.data.rows, []);
});

test('收藏和足迹单条移除失败后保留错误并核验实际列表', async () => {
  for (const name of ['favorites', 'browse-history']) {
    const { p } = page(name);
    p.client = {
      cancelFavorite: async () => {
        throw Error('network unknown');
      },
      deleteHistory: async () => {
        throw Error('network unknown');
      },
      favorites: async () => ({ records: [{ id: '1', spuId: '7' }], total: 1 }),
      history: async () => ({ records: [{ id: '1', spuId: '7' }], total: 1 }),
    };
    await p.remove({ currentTarget: { dataset: { id: '7' } } });
    assert.match(p.data.error, /network unknown/);
    assert.equal(p.data.rows[0].spuId, '7');
    assert.equal(p.data.loading, false);
  }
});

test('首页 Banner 点击只跳转站内页面，外链复制后提示', () => {
  const { p } = page('store');
  const navigations = [];
  const copies = [];
  global.wx = {
    navigateTo: (o) => navigations.push(o.url),
    setClipboardData: (o) => copies.push(o.data),
    showToast() {},
  };
  p.data.banners = [
    { id: '1', url: '/pages/seckill/index' },
    { id: '2', url: 'https://example.test/act' },
  ];
  p.banner({ currentTarget: { dataset: { id: '1' } } });
  p.banner({ currentTarget: { dataset: { id: '2' } } });
  assert.deepEqual(navigations, ['/pages/seckill/index']);
  assert.deepEqual(copies, ['https://example.test/act']);
});

test('商品列表切换排序回到第一页并保留分类条件', async () => {
  let definition;
  global.Page = (value) => {
    definition = value;
  };
  const path = require.resolve('../pages/store/index');
  delete require.cache[path];
  require(path);
  const calls = [];
  const page = {
    ...definition,
    data: {
      ...definition.data,
      categories: [
        { id: null, name: '全部' },
        { id: '2', name: '分类' },
      ],
      categoryIndex: 1,
      pageNum: 3,
    },
    setData(values) {
      Object.assign(this.data, values);
    },
    client: {
      products: async (q) => {
        calls.push(q);
        return { records: [], total: 0 };
      },
    },
  };
  await page.sort({ detail: { value: '2' } });
  assert.deepEqual(calls[0], {
    name: '',
    categoryId: '2',
    pageNum: 1,
    sortField: 'price',
    sortAsc: false,
  });
  assert.equal(page.data.pageNum, 1);
  assert.equal(page.data.loading, false);
  delete global.Page;
});

test('详情加载直接承接展示资料，选择有货规格且保留未知配送参数', async () => {
  let definition;
  global.Page = (value) => {
    definition = value;
  };
  const path = require.resolve('../pages/product/index');
  delete require.cache[path];
  require(path);
  const product = {
    id: '1',
    introduction: '原简介',
    sliderPicUrls: null,
    deliveryTypes: [1, 2],
    skus: [
      { id: '7', stock: 0 },
      { id: '8', stock: 2, weight: null, volume: '0.125' },
    ],
  };
  const page = {
    ...definition,
    data: { ...definition.data },
    productId: '1',
    member: () => null,
    store: { product: async () => product },
    setData(values) {
      Object.assign(this.data, values);
    },
  };
  await page.reload();
  assert.equal(page.data.product.introduction, '原简介');
  assert.equal(page.data.product.sliderPicUrls, null);
  assert.equal(page.data.skuIndex, 1);
  assert.equal(page.data.selected.weight, null);
  assert.equal(page.data.selected.volume, '0.125');
  product.skus.push({ id: '9', stock: 1, defaultSelected: true });
  await page.reload();
  assert.equal(page.data.selected.id, '9');
  product.skus[2].stock = 0;
  await page.reload();
  assert.equal(page.data.selected.id, '8');
  delete global.Page;
});

test('分类品牌已停用的商品仍可显示，但新加购不得发请求', async () => {
  const { p } = page('product');
  p.member = () => '1';
  let calls = 0;
  p.flow = { pending: () => null, submit: async () => calls++ };
  p.data.product = { purchaseEnabled: false };
  p.data.selected = { id: '7', stock: 4 };
  await p.add();
  assert.equal(calls, 0);
  assert.match(p.data.error, /暂不可购买/);
});
