const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createStoreClient, decodeOffers, decodeClaim } = require('../services/storefront');
const { createCartAddition } = require('../services/cartAddition');

test('多分类与排序完整传递，降序false不能丢失，非法条件不发送', async () => {
  const x = store({ records: [], total: 0 });
  await x.client.products({
    categoryIds: ['9223372036854775807', '2'],
    sortField: 'price',
    sortAsc: false,
    pageNum: 1,
  });
  assert.equal(x.calls[0].data.categoryIds, '9223372036854775807,2');
  assert.equal(x.calls[0].data.sortField, 'price');
  assert.equal(x.calls[0].data.sortAsc, false);
  await assert.rejects(x.client.products({ sortField: 'price desc; drop table', pageNum: 1 }));
  await assert.rejects(x.client.products({ categoryIds: ['0'], pageNum: 1 }));
  assert.equal(x.calls.length, 1);
});

test('详情保留简介轮播配送重量体积的原值和未知NULL', async () => {
  const value = {
    id: '1',
    name: '商品',
    introduction: '简介',
    sliderPicUrls: ['https://example.test/p.png'],
    deliveryTypes: [1, 2],
    deliveryTemplateId: '9223372036854775807',
    skus: [
      { id: '7', name: 'sku', price: '10.00', stock: 1, specs: [], weight: '1.250', volume: null },
    ],
  };
  const result = await store(value).client.product('1');
  assert.equal(result.introduction, '简介');
  assert.deepEqual(result.sliderPicUrls, value.sliderPicUrls);
  assert.equal(result.deliveryTemplateId, '9223372036854775807');
  assert.equal(result.skus[0].weight, '1.250');
  assert.equal(result.skus[0].volume, null);
  assert.equal(
    (await store({ ...value, introduction: null, sliderPicUrls: null }).client.product('1'))
      .sliderPicUrls,
    null,
  );
});
function store(result) {
  const calls = [];
  const client = createStoreClient({
    ready: true,
    baseUrl: 'https://api.example.test',
    request: async (q) => {
      calls.push(q);
      const value = typeof result === 'function' ? await result(q) : result;
      return {
        statusCode: 200,
        data: {
          code: 200,
          ...(q.url.endsWith('/products')
            ? { rows: value.records, total: value.total }
            : { data: value }),
        },
      };
    },
  });
  return { client, calls };
}
test('商品目录只走公开GET接口，不带会员和管理员身份', async () => {
  const x = store({
    records: [
      {
        id: 1,
        name: '商品',
        categoryId: 2,
        brandId: 3,
        image: 'http://bad',
        minPrice: '9007199254740993.00',
        maxPrice: '9007199254740993.00',
        available: true,
      },
    ],
    total: 1,
  });
  const r = await x.client.products({
    name: '商品',
    categoryId: '2',
    pageNum: 1,
    memberId: 999,
    status: 'OFF_SHELF',
  });
  assert.equal(r.records[0].minPrice, '9007199254740993.00');
  assert.equal(r.records[0].image, null);
  assert.equal(x.calls[0].method, 'GET');
  assert.equal(x.calls[0].header, undefined);
  assert.deepEqual(x.calls[0].data, { name: '商品', categoryId: '2', pageNum: 1, pageSize: 20 });
});
test('商品详情拒绝编号错配、重复SKU和不精确金额', async () => {
  for (const data of [
    { id: 2, name: 'other', skus: [] },
    { id: 1, name: 'goods', skus: [{ id: 7, name: 'sku', price: 10, stock: 2, specs: {} }] },
    {
      id: 1,
      name: 'goods',
      skus: [
        { id: 7, name: 'sku', price: '10.00', stock: 2, specs: {} },
        { id: 7, name: 'sku', price: '10.00', stock: 2, specs: {} },
      ],
    },
  ]) {
    await assert.rejects(store(data).client.product('1'));
  }
});
test('规格展示完整键值组合，商品描述保持纯文本', async () => {
  const data = {
    id: 1,
    name: 'goods',
    description: '<script>ignored-as-text</script>',
    skus: [{ id: 7, name: 'sku', price: '10.00', stock: 0, specs: { 颜色: '红', 尺寸: 'M' } }],
  };
  const r = await store(data).client.product('1');
  assert.match(r.skus[0].label, /颜色:红/);
  assert.match(r.skus[0].label, /尺寸:M/);
  assert.equal(r.skus[0].stock, 0);
  data.skus[0].defaultSelected = true;
  assert.equal((await store(data).client.product('1')).skus[0].defaultSelected, true);
  data.skus[0].defaultSelected = 'false';
  await assert.rejects(store(data).client.product('1'), /默认规格/);
  assert.equal(r.description, data.description);
});
function flow() {
  const saved = new Map();
  let member = '1';
  const calls = [];
  const f = createCartAddition({
    storage: {
      get: (k) => saved.get(k),
      set: (k, v) => saved.set(k, v),
      remove: (k) => saved.delete(k),
    },
    currentMember: () => member,
    newRequestNo: () => 'ADD-ONE',
    client: {
      saveCart: async (id, v) => {
        calls.push({ id, ...v });
        return {
          requestNo: v.requestNo,
          productId: id,
          addedQuantity: v.quantity,
          quantity: v.quantity,
        };
      },
    },
  });
  return { f, saved, calls, switch: () => (member = '2') };
}
test('加购先保存意图，未知结果保留同一请求且重试忽略新输入', async () => {
  const x = flow();
  let first = true;
  const original = x.f;
  let calls = 0;
  const saved = new Map();
  const f = createCartAddition({
    storage: {
      get: (k) => saved.get(k),
      set: (k, v) => saved.set(k, v),
      remove: (k) => saved.delete(k),
    },
    currentMember: () => '1',
    newRequestNo: () => 'KEY',
    client: {
      saveCart: async (p, v) => {
        calls++;
        assert.ok(saved.size);
        if (first) {
          first = false;
          throw Error('lost');
        }
        assert.deepEqual(v, { quantity: 3, selected: true });
        assert.equal(p, '7');
        return { requestNo: 'KEY', productId: '7', addedQuantity: 3, quantity: 3 };
      },
    },
  });
  await assert.rejects(f.submit({ productId: '7', quantity: 3 }));
  assert.ok(f.pending());
  await f.submit({ productId: '99', quantity: 9 });
  assert.equal(calls, 2);
  assert.equal(f.pending(), null);
  assert.ok(original);
});
test('存储失败或无效读回不允许发送加购请求', async () => {
  for (const fails of [true, false]) {
    let calls = 0;
    const f = createCartAddition({
      storage: {
        get: () => null,
        set: () => {
          if (fails) throw Error('storage');
        },
        remove: () => {},
      },
      currentMember: () => '1',
      newRequestNo: () => 'KEY',
      client: { saveCart: async () => calls++ },
    });
    await assert.rejects(f.submit({ productId: '7', quantity: 2 }));
    assert.equal(calls, 0);
  }
});
test('未确认结算阻止新加购，原加购重试仍允许', async () => {
  const x = flow();
  x.saved.set('lemnt.checkout.v2.1', { settlementId: 'pending' });
  await assert.rejects(x.f.submit({ productId: '7', quantity: 2 }), /未确认结算/);
  assert.equal(x.calls.length, 0);
  x.saved.set('lemnt.cart-add.v2.1', { productId: '7', quantity: 2, requestNo: 'OLD' });
  await x.f.submit({});
  assert.equal(x.calls.length, 1);
});
test('加购返回期间换号保留原会员记录且不删除其他会员意图', async () => {
  let member = '1';
  const saved = new Map();
  const f = createCartAddition({
    storage: {
      get: (k) => saved.get(k),
      set: (k, v) => saved.set(k, v),
      remove: (k) => saved.delete(k),
    },
    currentMember: () => member,
    newRequestNo: () => 'KEY',
    client: {
      saveCart: async () => {
        member = '2';
        return { requestNo: 'KEY', productId: '7', addedQuantity: 2, quantity: 2 };
      },
    },
  });
  await assert.rejects(f.submit({ productId: '7', quantity: 2 }), /已变化/);
  assert.ok(saved.has('lemnt.cart-add.v2.1'));
  assert.equal(f.pending(), null);
});
test('加购错误回执保留意图，不把不匹配数量当作成功', async () => {
  const saved = new Map();
  const f = createCartAddition({
    storage: {
      get: (k) => saved.get(k),
      set: (k, v) => saved.set(k, v),
      remove: (k) => saved.delete(k),
    },
    currentMember: () => '1',
    newRequestNo: () => 'KEY',
    client: {
      saveCart: async () => ({
        requestNo: 'OTHER',
        productId: '99',
        addedQuantity: 2,
        quantity: 2,
      }),
    },
  });
  await assert.rejects(f.submit({ productId: '7', quantity: 2 }), /未确认/);
  assert.ok(f.pending());
});
test('优惠券必须有完整规则和合法状态，领券回执核对本人和模板', () => {
  const t = {
    id: 3,
    name: 'coupon',
    kind: 'FIXED',
    enabled: true,
    threshold: '10.00',
    fixedAmount: '2.00',
    totalCount: 3,
    issuedCount: 1,
    validFrom: '2026-10-25 00:00:00',
    validUntil: '2026-11-01 00:00:00',
  };
  const decoded = decodeOffers({
    records: [{ template: t, couponId: null, couponStatus: null, usable: false, claimable: true }],
    total: 1,
  });
  assert.equal(decoded.records[0].rule, '减2.00元');
  assert.equal(decoded.records[0].remaining, 2);
  assert.throws(() =>
    decodeOffers({
      records: [{ template: { ...t, fixedAmount: 2 }, claimable: true, usable: false }],
      total: 1,
    }),
  );
  assert.throws(() =>
    decodeClaim({ id: 1, templateId: 3, memberId: 2, status: 'AVAILABLE' }, '1', '3'),
  );
  assert.throws(() =>
    decodeClaim({ id: 1, templateId: 2, memberId: 1, status: 'AVAILABLE' }, '1', '3'),
  );
});
test('重复点击不会并行发送加购，清理失败可以继续核验原回执', async () => {
  let resolve;
  const saved = new Map();
  let removes = 0;
  const f = createCartAddition({
    storage: {
      get: (k) => saved.get(k),
      set: (k, v) => saved.set(k, v),
      remove: (k) => {
        if (removes++ === 0) throw Error('storage cleanup');
        saved.delete(k);
      },
    },
    currentMember: () => '1',
    newRequestNo: () => 'KEY',
    client: { saveCart: async () => new Promise((r) => (resolve = r)) },
  });
  const pending = f.submit({ productId: '7', quantity: 2 });
  await assert.rejects(f.submit({ productId: '7', quantity: 2 }), /正在加购/);
  resolve({ requestNo: 'KEY', productId: '7', addedQuantity: 2, quantity: 2 });
  await assert.rejects(pending, /cleanup/);
  assert.ok(f.pending());
  const retry = f.submit({ productId: '99', quantity: 4 });
  resolve({ requestNo: 'KEY', productId: '7', addedQuantity: 2, quantity: 2 });
  await retry;
  assert.equal(f.pending(), null);
});

test('已领过券仍可继续领取，支持不限量和领取后有效期', () => {
  const t = {
    id: 3,
    name: '多次领取',
    kind: 'FIXED',
    enabled: true,
    threshold: '0.00',
    fixedAmount: '2.00',
    totalCount: -1,
    issuedCount: 20,
    takeLimitCount: 3,
    validityType: 'TERM',
    fixedStartTerm: 1,
    fixedEndTerm: 7,
  };
  const row = decodeOffers({
    records: [{ template: t, couponId: 8, couponStatus: 'USED', usable: false, claimable: true }],
    total: 1,
  }).records[0];
  assert.equal(row.claimable, true);
  assert.equal(row.remaining, '不限');
  assert.equal(row.takeLimitCount, 3);
  assert.match(row.validFrom, /1天/);
});
test('券包读取原券快照，同模板多券使用独立编号且包含过期状态', () => {
  const { decodeWallet } = require('../services/storefront');
  const terms = {
    name: '原券名称',
    kind: 'FIXED',
    threshold: '10.00',
    fixedAmount: '2.00',
    validFrom: '2026-10-01 00:00:00',
    validUntil: '2026-10-20 00:00:00',
  };
  const result = decodeWallet({
    records: [
      { couponId: 8, templateId: 3, couponStatus: 'EXPIRED', terms, usable: false },
      { couponId: 9, templateId: 3, couponStatus: 'AVAILABLE', terms, usable: true },
    ],
    total: 2,
  });
  assert.deepEqual(
    result.records.map((x) => x.id),
    ['8', '9'],
  );
  assert.equal(result.records[0].name, '原券名称');
  assert.equal(result.records[0].status, 'EXPIRED');
  assert.throws(() =>
    decodeWallet({
      records: [{ couponId: 8, templateId: 3, couponStatus: 'EXPIRED', terms, usable: true }],
      total: 1,
    }),
  );
});

test('商品详情使用规格对象列表，保留旧名值读取并拒绝部分缺号', async () => {
  const product = {
    id: 1,
    name: 'goods',
    skus: [
      {
        id: 7,
        name: 'sku',
        price: '10.00',
        stock: 2,
        specs: [
          {
            specId: '9223372036854775807',
            specName: '颜色',
            specValueId: '9223372036854775806',
            specValueName: '黑色',
          },
        ],
      },
    ],
  };
  const result = await store(product).client.product('1');
  assert.equal(result.skus[0].label, '颜色:黑色');
  product.skus[0].specs[0].specValueId = null;
  await assert.rejects(store(product).client.product('1'), /必须成对/);
});

test('首页 Banner 只走公开接口并按位置读取', async () => {
  const row = {
    id: 1,
    title: '首页',
    url: '/pages/store/index',
    picUrl: 'https://example.test/b.png',
  };
  const x = store([row]);
  const rows = await x.client.banners(1);
  assert.deepEqual(rows, [{ ...row, id: '1' }]);
  assert.equal(x.calls[0].url, 'https://api.example.test/mall/app/banners');
  assert.deepEqual(x.calls[0].data, { position: 1 });
  assert.throws(() => x.client.banners(6), /位置/);
  await assert.rejects(store([{ ...row, picUrl: 'http://bad' }]).client.banners(1), /图片/);
});

test('分类按IDs查询保留长编号，空集合不会退回全量', async () => {
  const x = store([]);
  await x.client.categories(['9223372036854775807', '2']);
  assert.deepEqual(x.calls[0].data, { ids: '9223372036854775807,2' });
  await x.client.categories([]);
  assert.deepEqual(x.calls[1].data, { ids: '' });
});

test('商品详情保留禁购标记，旧接口缺少标记时不默认可购买', async () => {
  const value = { id: '1', name: '商品', skus: [] };
  assert.equal(
    (await store({ ...value, purchaseEnabled: false }).client.product('1')).purchaseEnabled,
    false,
  );
  assert.equal(
    (await store({ ...value, purchaseEnabled: true }).client.product('1')).purchaseEnabled,
    true,
  );
  assert.equal((await store(value).client.product('1')).purchaseEnabled, false);
  await assert.rejects(
    store({ ...value, purchaseEnabled: 'false' }).client.product('1'),
    /购买状态/,
  );
});

test('商品参数只展示商品事实，不制造参数、售价或销售规格', async () => {
  const v = {
    id: '1',
    name: '布料',
    skus: [],
    parameters: [
      { name: '材质', value: '棉' },
      { name: '产地', value: '杭州' },
    ],
  };
  const result = await store(v).client.product('1');
  assert.deepEqual(result.parameters, v.parameters);
  assert.deepEqual(result.skus, []);
  assert.deepEqual((await store({ ...v, parameters: null }).client.product('1')).parameters, []);
  for (const parameters of [
    [{ name: '空', value: ' ' }],
    [...v.parameters, v.parameters[0]],
    'bad',
  ]) {
    await assert.rejects(store({ ...v, parameters }).client.product('1'));
  }
});

test('列表与详情只取真实净销量：兼容旧响应时不把展示销量当实际值', async () => {
  const item = {
    id: 1,
    name: '商品',
    categoryId: 2,
    brandId: 3,
    minPrice: '1.00',
    maxPrice: '1.00',
    available: true,
  };
  for (const actual of [0, 7, null]) {
    const payload = { ...item, salesCount: actual, displaySalesCount: 3000, skus: [] };
    const page = await store({ records: [payload], total: 1 }).client.products({ pageNum: 1 });
    const detail = await store(payload).client.product('1');
    for (const shown of [page.records[0], detail]) {
      assert.equal(shown.salesCount, actual);
      assert.equal(shown.displaySalesCount, undefined);
    }
  }
});
