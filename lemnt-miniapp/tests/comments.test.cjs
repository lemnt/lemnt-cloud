const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createCommentClient } = require('../services/comments');
const row = {
  id: '9223372036854775807',
  spuId: '2',
  skuId: '3',
  score: 4,
  content: '评价',
  replyStatus: false,
  anonymous: true,
  userNickname: '匿名用户',
  createTime: '2026-10-29 10:00:00',
};
const input = {
  orderNo: 'ORD1',
  skuId: '3',
  descriptionScores: 5,
  benefitScores: 4,
  anonymous: true,
  picUrls: ['https://example.test/a.png'],
  content: '评价',
};
function client(response) {
  let token = 'member1';
  const calls = [];
  return {
    calls,
    switch: () => (token = 'member2'),
    api: createCommentClient({
      ready: true,
      baseUrl: 'https://example.test',
      getMemberToken: () => token,
      request: async (request) => {
        calls.push(request);
        return response(request);
      },
    }),
  };
}
test('公开评价按商品和评分tab分页，不发送会员Token或后台条件', async () => {
  const x = client(async () => ({ statusCode: 200, data: { code: 200, rows: [row], total: 1 } }));
  const result = await x.api.page({ spuId: '2', type: 0, pageNum: 1, visible: false });
  assert.equal(result.records[0].id, row.id);
  assert.equal(result.records[0].descriptionScores, null);
  assert.equal(x.calls[0].url, 'https://example.test/app/comments');
  assert.equal(x.calls[0].method, 'GET');
  assert.equal(x.calls[0].header, undefined);
  assert.deepEqual(x.calls[0].data, { spuId: '2', type: 0, pageNum: 1, pageSize: 20 });
});
test('评价写入只提交业务输入，身份快照和显示状态不能由调用者伪造', async () => {
  const x = client(async () => ({ statusCode: 200, data: { code: 200, data: { id: '9' } } }));
  assert.deepEqual(
    await x.api.create({ ...input, memberId: '99', visible: true, userNickname: '伪造' }),
    { id: '9' },
  );
  assert.equal(x.calls[0].url, 'https://example.test/mall/app/comments');
  assert.equal(x.calls[0].method, 'POST');
  assert.deepEqual(x.calls[0].data, input);
  assert.equal(x.calls[0].header.Authorization, 'Bearer member1');
});
test('未登录可读取公开评价，但投稿前拒绝且不发送请求', async () => {
  const calls = [];
  const api = createCommentClient({
    ready: true,
    baseUrl: 'https://example.test/',
    request: async (request) => {
      calls.push(request);
      return { statusCode: 200, data: { code: 200, rows: [], total: 0 } };
    },
  });
  assert.deepEqual(await api.page({ spuId: '2' }), { records: [], total: 0 });
  assert.equal(calls[0].url, 'https://example.test/app/comments');
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].header, undefined);
  await assert.rejects(api.create(input), /请先登录/);
  assert.equal(calls.length, 1);
});
test('无效评分、图片或内容不发写请求；换号后拒绝原响应', async () => {
  const x = client(async () => ({ statusCode: 200, data: { code: 200, data: { id: '9' } } }));
  await assert.rejects(x.api.create({ ...input, benefitScores: 6 }), /评分/);
  await assert.rejects(x.api.create({ ...input, picUrls: ['http://example.test/a.png'] }), /图片/);
  assert.equal(x.calls.length, 0);
  const changed = client(async () => {
    changed.switch();
    return { statusCode: 200, data: { code: 200, data: { id: '9' } } };
  });
  await assert.rejects(changed.api.create(input), /会员已切换/);
});
test('写入超时标记结果未知且不自动重试，明确业务拒绝允许修正', async () => {
  const x = client(async () => {
    throw Error('timeout');
  });
  await assert.rejects(x.api.create(input), (e) => e.unconfirmed === true);
  assert.equal(x.calls.length, 1);
  const known = client(async () => ({ statusCode: 400, data: { detail: '订单未完成' } }));
  await assert.rejects(
    known.api.create(input),
    (e) => e.unconfirmed === false && e.message === '订单未完成',
  );
});
function page(name) {
  let definition;
  global.Page = (v) => (definition = v);
  delete require.cache[require.resolve('../pages/' + name + '/index')];
  require('../pages/' + name + '/index');
  let token = 'one';
  global.getApp = () => ({ globalData: { memberSession: { accessToken: token, memberId: '1' } } });
  return {
    p: {
      ...definition,
      data: JSON.parse(JSON.stringify(definition.data)),
      setData(v) {
        Object.assign(this.data, v);
      },
    },
    switch: () => (token = 'two'),
  };
}
test('结果未知时冻结原评价，重试仍发送原输入，不显示伪造成功', async () => {
  const { p } = page('comment-create');
  p.ownerToken = 'one';
  p.orderNo = 'ORD1';
  p.skuId = '3';
  p.orderItemId = '301';
  p.data.eligible = true;
  p.data.content = '原评价';
  const sent = [];
  p.client = {
    create: async (payload) => {
      sent.push({ ...payload });
      if (sent.length === 1) throw Object.assign(Error('timeout'), { unconfirmed: true });
      return { id: '9' };
    },
  };
  await p.submit();
  assert.equal(p.data.pending, true);
  assert.equal(p.data.success, '');
  p.input({ currentTarget: { dataset: { field: 'content' } }, detail: { value: '不能修改' } });
  assert.equal(p.data.content, '原评价');
  await p.submit();
  assert.deepEqual(sent[0], sent[1]);
  assert.equal(p.data.submitted, true);
  assert.match(p.data.success, /9/);
});
test('评价创建页从服务端核验完成状态和订单SKU，不能仅依赖URL', async () => {
  const { p } = page('comment-create');
  p.ownerToken = 'one';
  p.orderNo = 'ORD1';
  p.skuId = '3';
  p.trade = {
    order: async () => ({ orderNo: 'ORD1', status: 'PAID', items: [{ productId: '3' }] }),
  };
  await p.load();
  assert.equal(p.data.eligible, false);
  p.trade = {
    order: async () => ({ orderNo: 'ORD1', status: 'COMPLETED', items: [{ productId: '4' }] }),
  };
  await p.load();
  assert.equal(p.data.eligible, false);
  p.trade = {
    order: async () => ({
      orderNo: 'ORD1',
      status: 'COMPLETED',
      items: [
        {
          productId: '3',
          orderItemId: '301',
          commentStatus: false,
          spuId: '2',
          productName: '订单商品',
        },
      ],
    }),
  };
  await p.load();
  assert.equal(p.data.eligible, true);
  assert.equal(p.data.spuId, '2');
});
test('换号清理私人评价输入，公开列表错误清理旧记录', async () => {
  const x = page('comment-create');
  x.p.ownerToken = 'one';
  x.p.data.content = '个人评价';
  x.switch();
  x.p.onShow();
  assert.equal(x.p.data.content, '');
  assert.equal(x.p.data.eligible, false);
  const { p } = page('comments');
  p.spuId = '2';
  p.data.rows = [row];
  p.client = {
    page: async () => {
      throw Error('network');
    },
  };
  await p.load();
  assert.deepEqual(p.data.rows, []);
  assert.equal(p.data.total, 0);
  assert.match(p.data.error, /network/);
});
test('评价新页面使用真实订单项ID而不是SKU，已评仅允许原请求核验', async () => {
  const { p } = page('comment-create');
  p.ownerToken = 'one';
  p.orderNo = 'ORD1';
  p.skuId = '3';
  p.requestedOrderItemId = '301';
  p.trade = {
    order: async () => ({
      orderNo: 'ORD1',
      status: 'COMPLETED',
      items: [{ productId: '3', orderItemId: '301', commentStatus: false, spuId: '2' }],
    }),
  };
  await p.load();
  p.data.content = '真实行评价';
  let submitted;
  p.client = {
    create: async (value) => {
      submitted = value;
      return { id: '9' };
    },
  };
  await p.submit();
  assert.equal(submitted.orderItemId, '301');
  assert.notEqual(submitted.orderItemId, submitted.skuId);
  p.data.submitted = false;
  p.trade = {
    order: async () => ({
      orderNo: 'ORD1',
      status: 'COMPLETED',
      items: [{ productId: '3', orderItemId: '301', commentStatus: true }],
    }),
  };
  await p.load();
  assert.equal(p.data.eligible, false);
  assert.match(p.data.error, /已评价/);
  p.pending = { ...submitted };
  await p.load();
  assert.equal(p.data.eligible, true);
});
test('伪造其他订单项ID不能仅靠同SKU通过页面核验', async () => {
  const { p } = page('comment-create');
  p.ownerToken = 'one';
  p.orderNo = 'ORD1';
  p.skuId = '3';
  p.requestedOrderItemId = '999';
  p.trade = {
    order: async () => ({
      orderNo: 'ORD1',
      status: 'COMPLETED',
      items: [{ productId: '3', orderItemId: '301', commentStatus: false }],
    }),
  };
  await p.load();
  assert.equal(p.data.eligible, false);
  assert.match(p.data.error, /商品不在/);
});
test('传输明确发送服务端读取的长订单项ID，不生成或改写为SKU', async () => {
  const x = client(async () => ({ statusCode: 200, data: { code: 200, data: { id: '9' } } }));
  await x.api.create({ ...input, orderItemId: '9223372036854775807' });
  assert.equal(x.calls[0].data.orderItemId, '9223372036854775807');
  assert.equal(x.calls[0].data.skuId, '3');
});

test('评价汇总只向公开 GET 发送真实 SPU，按全部/好/中/差计数，未知不充当零', async () => {
  const counts = { total: 6, good: 3, neutral: 2, poor: 1 };
  const x = client(async () => ({ statusCode: 200, data: { code: 200, data: counts } }));
  assert.deepEqual(await x.api.summary('9223372036854775807'), counts);
  assert.equal(x.calls[0].url, 'https://example.test/app/comments/summary');
  assert.equal(x.calls[0].method, 'GET');
  assert.deepEqual(x.calls[0].data, { spuId: '9223372036854775807' });
  assert.equal(x.calls[0].header, undefined);
  counts.total = 7;
  await assert.rejects(x.api.summary('2'), /统计不合法/);
});

test('评价页从汇总显示四个数；旧服务没有汇总时保留筛选和列表，不显示假零', async () => {
  let page;
  global.Page = (definition) => {
    page = definition;
  };
  const path = require.resolve('../pages/comments/index');
  delete require.cache[path];
  require(path);
  const context = {
    ...page,
    data: { ...page.data, ready: true },
    spuId: '2',
    setData(v) {
      Object.assign(this.data, v);
    },
    client: {
      summary: async () => ({ total: 3, good: 2, neutral: 1, poor: 0 }),
      page: async () => ({ records: [row], total: 1 }),
    },
  };
  await context.refresh();
  assert.deepEqual(context.data.types, ['全部（3）', '好评（2）', '中评（1）', '差评（0）']);
  context.client.summary = async () => {
    throw Error('旧服务');
  };
  await context.refresh();
  assert.deepEqual(context.data.types, ['全部', '好评', '中评', '差评']);
  assert.equal(context.data.rows[0].id, row.id);
  delete global.Page;
});
