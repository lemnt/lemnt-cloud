const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createCombinationClient } = require('../services/combination');

function setup(response) {
  const calls = [];
  const client = createCombinationClient({
    baseUrl: 'https://example.test',
    ready: true,
    getMemberToken: () => 'member-token',
    request: async (options) => {
      calls.push(options);
      return response;
    },
  });
  return { client, calls };
}

test('拼团活动列表、详情与可参团记录', async () => {
  const { client, calls } = setup({
    statusCode: 200,
    data: {
      code: 200,
      rows: [
        {
          id: 1,
          name: '两人团',
          spuId: 2,
          spuName: '商品',
          picUrl: null,
          marketPrice: '10.00',
          combinationPrice: '5.00',
          status: 0,
          startTime: '2026-11-01 00:00:00',
          endTime: '2026-11-02 00:00:00',
          userSize: 2,
        },
      ],
      total: 1,
    },
  });
  const page = await client.activities({ pageNum: 1 });
  assert.equal(page.records[0].combinationPrice, '5.00');
  assert.deepEqual(calls[0].data, { pageNum: 1, pageSize: 20 });
  assert.equal(calls[0].header.Authorization, undefined);

  const head = setup({
    statusCode: 200,
    data: {
      code: 200,
      data: [
        {
          id: '9',
          activityId: '1',
          combinationPrice: '5.00',
          spuId: '2',
          spuName: '商品',
          picUrl: null,
          skuId: '3',
          count: 1,
          userId: '2',
          nickname: '会员',
          avatar: null,
          headId: 0,
          status: 0,
          orderId: null,
          userSize: 2,
          userCount: 1,
          virtualGroup: false,
          expireTime: '2026-11-01 01:00:00',
        },
      ],
    },
  });
  assert.equal((await head.client.heads('1')).at(0).headId, '0');
});

test('我的拼团需要会员令牌，详情返回团长和成员', async () => {
  const { client, calls } = setup({ statusCode: 200, data: { code: 200, rows: [], total: 0 } });
  await client.records({ pageNum: 1 });
  assert.equal(calls[0].header.Authorization, 'Bearer member-token');
  assert.equal(calls[0].url, 'https://example.test/mall/app/combination/records');

  const detail = setup({
    statusCode: 200,
    data: {
      code: 200,
      data: {
        headRecord: {
          id: '9',
          activityId: '1',
          combinationPrice: '5.00',
          spuId: '2',
          spuName: '商品',
          picUrl: null,
          skuId: '3',
          count: 1,
          userId: '2',
          nickname: '会员',
          avatar: null,
          headId: 0,
          status: 1,
          orderId: '7',
          userSize: 2,
          userCount: 2,
          virtualGroup: false,
          expireTime: '2026-11-01 01:00:00',
        },
        memberRecords: [],
        orderId: '7',
      },
    },
  });
  const value = await detail.client.record('9');
  assert.equal(value.head.status, 1);
  assert.equal(value.orderId, '7');
});

test('未登录不发起拼团记录请求', async () => {
  const calls = [];
  const client = createCombinationClient({
    baseUrl: 'https://example.test',
    ready: true,
    getMemberToken: () => undefined,
    request: async (options) => {
      calls.push(options);
      return {};
    },
  });
  await assert.rejects(() => client.records({}), /登录/);
  assert.equal(calls.length, 0);
});

test('系统补位行可展示但不伪造会员，非补位的零会员仍拒绝',async()=>{
  const row={id:'8',activityId:'1',combinationPrice:'2.00',spuId:'19',spuName:'商品',skuId:'2',count:1,userId:'0',headId:'5',status:1,orderId:null,userSize:2,userCount:2,virtualGroup:true,expireTime:'2026-12-30'};
  const result=(r)=>setup({statusCode:200,data:{code:200,rows:[r],total:1}}).client.records();
  assert.equal((await result(row)).records[0].userId,'0');
  await assert.rejects(result({...row,virtualGroup:false}),/编号/);
});
test('会员从自己的参团记录进详情时保留自己的精确记录号，不改用团长编号',()=>{
  let def, url;
  global.Page=d=>{def=d;};global.wx={navigateTo:v=>{url=v.url;}};
  delete require.cache[require.resolve('../pages/combination-records/index')];
  require('../pages/combination-records/index');
  const row={id:'9007199254740995',headId:'9007199254740994'};
  def.open.call({data:{rows:[row]}},{currentTarget:{dataset:{id:row.id}}});
  assert.equal(url,'/pages/combination-records/index?id='+row.id);
});

test('失败团自己的真实售后进度可见，其他成员和历史无回执不显示退款成功', async () => {
  const headRecord = { id: '9', activityId: '1', combinationPrice: '5.00', spuId: '2', spuName: '商品',
    skuId: '3', count: 1, userId: '2', headId: '0', status: 2, userSize: 3, userCount: 1, expireTime: '2026-12-31' };
  async function read(orderId, refundProgress) {
    return (await setup({ statusCode: 200, data: { code: 200, data: {
      headRecord, memberRecords: [], orderId, refundProgress,
    } } }).client.record('9')).refundProgress;
  }
  assert.equal(await read('9223372036854775807', 'WAIT_APPROVAL'), '已申请售后，待商家审核');
  assert.equal(await read('7', 'WAIT_FUNDS'), '原路退款待确认');
  assert.equal(await read('7', 'DONE'), '退款及权益返还已确认');
  assert.equal(await read(null, 'DONE'), '');
  assert.equal(await read('7', null), '');
});
