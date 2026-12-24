import { expect, it } from 'vitest';
import {
  bargainRuleExample,
  campaignStockExample,
  rewardExample,
  skuRuleExample,
} from './campaignRulePreview';

it('满减按最高命中阶梯，不叠加，超安全整数金额仍精确', () => {
  const rows = [
    { limit: '100.00', discountPrice: '5.00' },
    { limit: '9007199254740993.01', discountPrice: '0.02', freeDelivery: true, point: 7 },
  ];
  expect(rewardExample('PRICE', rows, '9007199254740993.00', 1)).toMatchObject({
    tier: 1,
    discount: '5.00',
    remaining: '9007199254740988.00',
  });
  expect(rewardExample('PRICE', rows, '9007199254740993.01', 1)).toMatchObject({
    tier: 2,
    discount: '0.02',
    remaining: '9007199254740992.99',
    row: rows[1],
  });
  expect(rewardExample('PRICE', rows, '99.99', 1)).toEqual({
    discount: '0.00',
    remaining: '99.99',
  });
  expect(rewardExample('PRICE', [...rows].reverse(), '10.00', 1)).toBeUndefined();
});

it('满件数门槛整数、按照适用金额封顶', () => {
  expect(
    rewardExample('COUNT', [{ limit: '2.00', discountPrice: '8.00' }], '5.00', 2),
  ).toMatchObject({
    tier: 1,
    discount: '5.00',
    remaining: '0.00',
  });
  expect(
    rewardExample('COUNT', [{ limit: '1.5', discountPrice: '1.00' }], '5.00', 2),
  ).toBeUndefined();
});

it('单件折扣用向下舍入；错误价格或无权限原价不会冒充真实报价', () => {
  const row = { skuId: '1', discountType: 'PERCENT' as const, discountRate: '8.888' };
  expect(skuRuleExample('discount', row, '19.99')).toBe('¥17.76（省 ¥2.23）');
  expect(skuRuleExample('discount', { ...row, discountRate: '10' }, '1.00')).toBe('待填写有效折扣');
  expect(
    skuRuleExample(
      'discount',
      { skuId: '1', discountType: 'PRICE', discountPrice: '0.01' },
      '9007199254740993.00',
    ),
  ).toBe('¥9007199254740992.99（省 ¥0.01）');
  expect(skuRuleExample('discount', row)).toBe('原价未读取，无法试算');
  expect(skuRuleExample('seckill', { skuId: '1', seckillPrice: '19.99' }, '19.99')).toBe(
    '活动价须大于 0 且低于原价',
  );
});

it('积分兑换预览是配置库存的合计，零现金补差合法；库存合计溢出被识别', () => {
  expect(skuRuleExample('point', { skuId: '1', point: 20, price: '0', exchangeCount: 2 })).toBe(
    '20 积分 + ¥0.00 / 件',
  );
  expect(
    campaignStockExample('point', [
      { skuId: '1', stock: 3, point: 20, price: '0' },
      { skuId: '2', stock: 2, point: 0, price: '0.01' },
    ]),
  ).toEqual({ stock: '5', valid: true, point: '60', cash: '0.02' });
  expect(
    campaignStockExample('seckill', [
      { skuId: '1', stock: 2147483647 },
      { skuId: '2', stock: 1 },
    ]),
  ).toEqual({ stock: '2147483648', valid: false });
});

it('砍价区间受底价限制，零分随机回退与服务端一致', () => {
  expect(bargainRuleExample('10.00', '8.00', '1.00', '3.00', 3, 2)).toMatchObject({
    lowest: '8.00',
    highest: '9.00',
    helpCount: 3,
    perMemberCount: 2,
  });
  expect(bargainRuleExample('10.00', '8.00', '0.00', '0.00', 3, 2)).toMatchObject({
    lowest: '8.00',
    highest: '8.00',
  });
  expect(bargainRuleExample('10.00', '8.00', '0.00', '1.00', 3, 2)).toMatchObject({
    lowest: '8.00',
    highest: '9.99',
  });
  expect(bargainRuleExample('10.00', '11.00', '1.00', '3.00', 3, 2)).toBeUndefined();
});
