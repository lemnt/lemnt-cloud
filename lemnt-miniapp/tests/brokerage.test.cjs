const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createBrokerageClient } = require('../services/brokerage');

function setup(data) {
  const calls = [];
  const client = createBrokerageClient({
    baseUrl: 'https://example.test',
    ready: true,
    getMemberToken: () => 'member-token',
    request: async (options) => {
      calls.push(options);
      return { statusCode: 200, data: { code: 200, ...data } };
    },
  });
  return { client, calls };
}

test('分销信息、绑定、记录与提现走会员接口', async () => {
  let x = setup({
    data: {
      id: 1,
      bindUserId: 2,
      bindNickname: '推广员',
      brokerageEnabled: true,
      brokeragePrice: '10.00',
      frozenPrice: '5.00',
      recoveryPrice: '0.00',
      firstLevelCount: 1,
      secondLevelCount: 2,
    },
  });
  assert.equal((await x.client.user()).brokeragePrice, '10.00');
  assert.equal(x.calls[0].url, 'https://example.test/trade/app/brokerage/user');
  x = setup({ data: true });
  await x.client.bind('2');
  assert.deepEqual(x.calls[0].data, { bindUserId: '2' });
  x = setup({
    rows: [
      {
        id: 3,
        bizId: 'TR1',
        bizType: 1,
        title: '佣金',
        price: '10.00',
        totalPrice: '10.00',
        status: 0,
        createTime: 't',
      },
      {
        id: 4,
        bizId: 'TR1',
        bizType: 4,
        title: '退款扣回佣金',
        price: '-3.25',
        totalPrice: '6.75',
        status: 1,
        createTime: 't',
      },
    ],
    total: 2,
  });
  const { records } = await x.client.records();
  assert.equal(records[0].price, '10.00');
  assert.equal(records[1].price, '-3.25');
  assert.equal(records[1].totalPrice, '6.75');
  x = setup({ data: 4 });
  assert.equal(await x.client.createWithdraw({ requestNo: 'WD-4', price: '4', type: 1 }), '4');
  assert.deepEqual(x.calls[0].data, {
    requestNo: 'WD-4',
    price: '4.00',
    type: 1,
    userName: null,
    userAccount: null,
    qrCodeUrl: null,
    bankName: null,
    bankAddress: null,
  });
  assert.throws(() => x.client.createWithdraw({ price: '0', type: 1 }), /金额/);
  assert.throws(() => x.client.createWithdraw({ price: '1', type: 9 }), /方式/);
});

let definition;
test('商品佣金单件区间保留精确金额和显式零', async () => {
  const { client, calls } = setup({
    data: { enabled: true, brokerageMinPrice: '0.00', brokerageMaxPrice: '3.25' },
  });
  assert.deepEqual(await client.productCommission('9007199254740993'), {
    enabled: true,
    min: '0.00',
    max: '3.25',
  });
  assert.equal(calls[0].url, 'https://example.test/trade/app/brokerage/product-commission');
  assert.deepEqual(calls[0].data, { spuId: '9007199254740993' });
});

function page() {
  delete require.cache[require.resolve('../pages/brokerage/index')];
  global.Page = (value) => {
    definition = value;
  };
  global.getApp = () => ({
    globalData: { memberSession: { memberId: '1', accessToken: 'token' } },
  });
  const storage = new Map();
  global.wx = {
    navigateTo() {},
    getStorageSync: (k) => storage.get(k),
    setStorageSync: (k, v) => storage.set(k, v),
    removeStorageSync: (k) => storage.delete(k),
  };
  require('../pages/brokerage/index');
  const value = { ...definition };
  value.data = JSON.parse(JSON.stringify(value.data));
  value.setData = function (next) {
    Object.assign(this.data, next);
  };
  return value;
}

test('分销页加载佣金并提交绑定与提现', async () => {
  const p = page();
  const calls = [];
  p.brokerage = {
    user: async () => ({
      brokeragePrice: '0.00',
      frozenPrice: '0.00',
      recoveryPrice: '2.00',
      firstLevelCount: 0,
      secondLevelCount: 0,
    }),
    records: async () => ({ records: [], total: 0 }),
    withdraws: async () => ({ records: [], total: 0 }),
    bind: async (id) => calls.push(['bind', id]),
    createWithdraw: async (input) => calls.push(['withdraw', input]),
  };
  await p.reload();
  assert.equal(p.data.user.brokeragePrice, '0.00');
  assert.equal(p.data.user.recoveryPrice, '2.00');
  p.data.bindId = '2';
  await p.bind();
  p.data.price = '4';
  p.data.type = 1;
  await p.withdraw();
  assert.deepEqual(
    calls.map((item) => item[0]),
    ['bind', 'withdraw'],
  );
});

test('提现超时复用请求号，查到已受理的原单后停止重提', async () => {
  const p = page();
  const keys = [];
  const records = [];
  p.brokerage = {
    user: async () => ({}),
    records: async () => ({ records: [] }),
    withdraws: async () => ({ records }),
    createWithdraw: async ({ requestNo }) => {
      keys.push(requestNo);
      throw Error('超时');
    },
  };
  await p.withdraw();
  await p.withdraw();
  assert.match(keys[0], /^WD-/);
  assert.equal(keys[0], keys[1]);
  records.push({ requestNo: keys[0] });
  await p.withdraw();
  assert.equal(keys.length, 2);
  assert.equal(p.data.withdraws.length, 1);
  assert.equal(wx.getStorageSync('brokerage.withdraw.1'), undefined);
});

test('核对上次提现期间切换会员，停止提交并清空收款信息', async () => {
  const p = page();
  wx.setStorageSync('brokerage.withdraw.1', 'WD-original');
  p.data.userAccount = 'sample-account';
  let posts = 0;
  p.brokerage = {
    withdraws: async () => {
      global.getApp = () => ({
        globalData: { memberSession: { memberId: '2', accessToken: 'changed' } },
      });
      return { records: [] };
    },
    createWithdraw: async () => {
      posts++;
    },
  };
  await p.withdraw();
  assert.equal(posts, 0);
  assert.equal(p.data.userAccount, '');
  assert.equal(wx.getStorageSync('brokerage.withdraw.1'), 'WD-original');
  assert.equal(wx.getStorageSync('brokerage.withdraw.2'), undefined);
});
