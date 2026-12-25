import { beforeEach, expect, it, vi } from 'vitest';
import { getActivityPage } from './promotionApi';
import { getSeckillActivityPage } from './seckillApi';
import { getCombinationActivityPage } from './combinationApi';
import { getBargainActivityPage } from './bargainApi';
import { getPointActivityPage } from './pointApi';
import { activityLifecycleTabs } from '../components/activityListPresentation';
import type { ActivityLifecycle } from '../types';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/api/request', () => ({ request }));
beforeEach(() => request.mockReset());
const base = {
  id: '9223372036854775807',
  name: '活动',
  status: 0,
  lifecycle: 'ACTIVE',
  startTime: '2026-12-01 00:00:00',
  endTime: '2026-12-31 00:00:00',
  remark: null,
  spuId: '9223372036854775806',
  spuName: '实际商品',
  skuId: '7',
  stock: 12,
  totalStock: 16,
  sort: 0,
  seckillPrice: '10.00',
  configIds: ['5'],
  totalLimitCount: 5,
  singleLimitCount: 2,
  combinationPrice: '10.00',
  virtualGroup: true,
  userSize: 2,
  limitDuration: 24,
  bargainFirstPrice: '15.00',
  bargainMinPrice: '10.00',
  helpMaxCount: 2,
  bargainCount: 2,
  successCount: 1,
  randomMinPrice: '0.50',
  randomMaxPrice: '2.00',
};
const rows = [
  {
    ...base,
    conditionType: 'PRICE',
    productScope: 'ALL',
    productScopeValues: [],
    rules: [{ limit: '100.00', discountPrice: '5.00' }],
  },
  {
    ...base,
    products: [
      { spuId: base.spuId, skuId: base.skuId, discountType: 'PRICE', discountPrice: '5.00' },
    ],
  },
  { ...base, products: [] },
  { ...base, products: [] },
  base,
] as const;
const pages = [
  (lifecycle?: ActivityLifecycle) =>
    getActivityPage('reward', { pageNum: 3, pageSize: 20, name: '活动', lifecycle }),
  (lifecycle?: ActivityLifecycle) =>
    getActivityPage('discount', { pageNum: 3, pageSize: 20, name: '活动', lifecycle }),
  (lifecycle?: ActivityLifecycle) =>
    getSeckillActivityPage({ pageNum: 3, pageSize: 20, configId: '5', lifecycle }),
  (lifecycle?: ActivityLifecycle) =>
    getCombinationActivityPage({ pageNum: 3, pageSize: 20, spuId: base.spuId, lifecycle }),
  (lifecycle?: ActivityLifecycle) =>
    getBargainActivityPage({ pageNum: 3, pageSize: 20, lifecycle }),
];
it('五种限时活动以真实生命周期请求分页，不截取当前页代替全量；大编号原样保留', async () => {
  for (const [i, page] of pages.entries()) {
    request.mockResolvedValue({ rows: [rows[i]], total: 105 });
    const result = await page('ACTIVE');
    expect(result.total).toBe(105);
    expect(result.records[0]).toMatchObject({ lifecycle: 'ACTIVE', id: base.id });
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({ lifecycle: 'ACTIVE', pageNum: 3, pageSize: 20 }),
      }),
    );
  }
});
it('老服务未返回生命周期或忽略过滤时提示升级/刷新，而非误报过滤结果', async () => {
  for (const [i, page] of pages.entries()) {
    request.mockResolvedValue({ rows: [{ ...rows[i], lifecycle: undefined }], total: 105 });
    await expect(page('ACTIVE')).rejects.toThrow('筛选结果不一致');
    request.mockResolvedValue({ rows: [{ ...rows[i], lifecycle: 'UPCOMING' }], total: 105 });
    await expect(page('ACTIVE')).rejects.toThrow('筛选结果不一致');
    request.mockResolvedValue({ rows: [{ ...rows[i], lifecycle: undefined }], total: 105 });
    expect((await page()).records[0].lifecycle).toBeUndefined();
  }
});
it('已有点商城仅按启停请求；时间型状态标签不会发送非法筛选', async () => {
  request.mockResolvedValue({ rows: [], total: 0 });
  await getPointActivityPage({ pageNum: 1, pageSize: 20, status: 0 });
  expect(request).toHaveBeenLastCalledWith({
    url: '/mall/promotion/point-activities',
    params: { status: 0, pageNum: 1, pageSize: 20 },
  });
  const onChange = vi.fn();
  const tabs = activityLifecycleTabs('ACTIVE', onChange);
  expect(tabs.items.map((tab) => tab.label)).toEqual([
    '全部活动',
    '未开始',
    '进行中',
    '已结束',
    '已关闭',
  ]);
  tabs.onChange('UPCOMING');
  tabs.onChange('all');
  expect(onChange.mock.calls).toEqual([['UPCOMING'], [undefined]]);
});

it('满减和折扣分页只需真实摘要，不需要暴露商品/券模板/SKU编号', async () => {
  const header = {
    id: base.id,
    name: base.name,
    status: base.status,
    lifecycle: base.lifecycle,
    startTime: base.startTime,
    endTime: base.endTime,
  };
  request.mockResolvedValue({
    rows: [
      {
        ...header,
        conditionType: 'PRICE',
        overview: {
          ruleCount: 5,
          firstLimit: '100.00',
          firstDiscountPrice: '20.00',
          firstFreeDelivery: true,
          firstPoint: 3,
          firstCouponGift: true,
        },
      },
    ],
    total: 41,
  });
  const reward = (await pages[0]('ACTIVE')).records[0];
  expect(reward).toMatchObject({
    rewardOverview: {
      ruleCount: 5,
      first: {
        limit: '100.00',
        discountPrice: '20.00',
        freeDelivery: true,
        point: 3,
        couponGift: true,
      },
    },
  });
  expect(reward).not.toHaveProperty('rules');
  expect(reward).not.toHaveProperty('productScopeValues');
  request.mockResolvedValue({
    rows: [
      {
        ...header,
        overview: {
          ruleCount: 11,
          productCount: 2,
          firstDiscountType: 'PERCENT',
          firstDiscountPercent: 8500,
          firstDiscountPrice: null,
        },
      },
    ],
    total: 41,
  });
  const discount = (await pages[1]('ACTIVE')).records[0];
  expect(discount).toMatchObject({
    discountOverview: {
      ruleCount: 11,
      productCount: 2,
      first: { discountType: 'PERCENT', discountPercent: 8500, discountPrice: null },
    },
  });
  expect(discount).not.toHaveProperty('products');
  request.mockResolvedValue({
    rows: [{ ...header, overview: { ruleCount: 1, productCount: 2 } }],
    total: 1,
  });
  await expect(pages[1]('ACTIVE')).rejects.toThrow('商品数量不合法');
});
