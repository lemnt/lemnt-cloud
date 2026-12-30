const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createStoreClient } = require('../services/storefront');
const { tapBanner } = require('../services/placementBanner');
const { readFileSync } = require('node:fs');
const path = require('node:path');
test('公开点击仅发 PUT、保持 Long、无需会员凭据，禁用或未确认不假算', async () => {
  let calls = [];
  let ok = true;
  const client = createStoreClient({
    ready: true,
    baseUrl: 'https://example.test',
    getMemberToken: () => {
      throw Error('不应读取会员身份');
    },
    request: async (q) => {
      calls.push(q);
      return { statusCode: 200, data: { code: 200, data: ok } };
    },
  });
  await client.browseBanner('9223372036854775807');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'PUT');
  assert.equal(calls[0].header, undefined);
  assert.equal(calls[0].url, 'https://example.test/mall/app/banners/9223372036854775807/browse');
  await assert.rejects(client.browseBanner('9223372036854775808'));
  ok = false;
  await assert.rejects(client.browseBanner('4'), /未确认/);
});
test('真实点击只计已显示、可导航的行，快速双击不重复；计数失败不阻止导航', async () => {
  const rows = [
    { id: '99', url: '/pages/coupons/index' },
    { id: '2', url: '/pages/cashier/index' },
  ];
  let visits = [],
    counts = [];
  const host = {
    client: {
      browseBanner: async (id) => {
        counts.push(id);
        throw Error('离线');
      },
    },
  };
  const api = { navigateTo: (o) => visits.push(o.url) };
  tapBanner(host, rows, '9', api, 100);
  tapBanner(host, rows, '2', api, 101);
  tapBanner(host, rows, '99', api, 102);
  tapBanner(host, rows, '99', api, 150);
  tapBanner(host, rows, '99', api, 1200);
  assert.deepEqual(visits, ['/pages/coupons/index', '/pages/coupons/index']);
  assert.deepEqual(counts, ['99', '99']);
});
test('位置按页面真实绑定；旧请求晚返回或页面卸载不覆盖新广告', async () => {
  let definition;
  global.Component = (d) => {
    definition = d;
  };
  require('../components/placement-banner/index');
  const read = (file) => readFileSync(path.resolve(__dirname, '../pages/' + file), 'utf8');
  for (const [page, pos] of [
    ['seckill', '2'],
    ['combination', '3'],
    ['bargain', '3'],
    ['promotion-rule', "{{type === 'REWARD' ? 5 : 4}}"],
  ]) {
    assert.equal(
      JSON.parse(read(page + '/index.json')).usingComponents['placement-banner'],
      '/components/placement-banner/index',
    );
    assert.ok(read(page + '/index.wxml').includes('position="' + pos + '"'));
  }
  let resolvers = new Map();
  const host = {
    ...definition.methods,
    alive: true,
    data: { position: 2, rows: [] },
    setData(v) {
      Object.assign(this.data, v);
    },
    client: { banners: (p) => new Promise((r) => resolvers.set(p, r)) },
  };
  const old = host.refresh();
  host.data.position = 4;
  const next = host.refresh();
  resolvers.get(4)([{ id: '44' }]);
  await next;
  resolvers.get(2)([{ id: '22' }]);
  await old;
  assert.deepEqual(host.data.rows, [{ id: '44' }]);
  const pending = host.refresh();
  definition.lifetimes.detached.call(host);
  resolvers.get(4)([{ id: 'new' }]);
  await pending;
  assert.deepEqual(host.data.rows, []);
});
