import { expect, it } from 'vitest';
import {
  discountProductCount,
  discountRuleOverview,
  rewardRuleOverview,
} from './activityListPresentation';
import type { ActivityListRow } from '../types';

const row: ActivityListRow = {
  id: '9007199254740993',
  name: '营销活动',
  status: 0,
  startTime: '2026-12-01 00:00:00',
  endTime: '2026-12-31 23:59:59',
  remark: null,
};
it('缺失与明确空的规则区分，绝不虚构活动内容', () => {
  expect(rewardRuleOverview(row)).toBe('未返回规则');
  expect(discountRuleOverview(row)).toBe('未返回规则');
  expect(discountProductCount(row)).toBe('未返回商品');
  expect(discountRuleOverview({ ...row, products: [] })).toBe('无规则');
});
it('满减规则概览保留金额精度、条件和赠送信息', () => {
  expect(
    rewardRuleOverview({
      ...row,
      conditionType: 'PRICE',
      rules: [
        { limit: '100.00', discountPrice: '10.00', freeDelivery: true, point: 5 },
        { limit: '200.00', discountPrice: '30.00' },
      ],
    }),
  ).toBe('满100.00元减10.00元 · 包邮 · 赠5积分 · 共2档');
});
it('折扣概览按真实规则数与不同SPU计数，不混淆SKU和商品', () => {
  const value: ActivityListRow = {
    ...row,
    products: [
      {
        spuId: row.id,
        skuId: '1',
        discountType: 'PERCENT',
        discountPercent: 8500,
        discountPrice: null,
      },
      {
        spuId: row.id,
        skuId: '2',
        discountType: 'PRICE',
        discountPercent: null,
        discountPrice: '5.00',
      },
    ],
  };
  expect(discountProductCount(value)).toBe('1件商品');
  expect(discountRuleOverview(value)).toBe('8.5折 · 共2个SKU规则');
});

it('紧凑摘要区分规则总数、商品总数及首档，零和未读取不混淆', () => {
  expect(
    rewardRuleOverview({
      ...row,
      conditionType: 'COUNT',
      rewardOverview: {
        ruleCount: 5,
        first: {
          limit: '10.00',
          discountPrice: '20.00',
          freeDelivery: true,
          point: 3,
          couponGift: true,
        },
      },
    }),
  ).toBe('满10.00件减20.00元 · 包邮 · 赠3积分 · 赠券 · 共5档');
  expect(
    discountRuleOverview({
      ...row,
      discountOverview: {
        ruleCount: 11,
        productCount: 2,
        first: { discountType: 'PERCENT', discountPercent: 8500, discountPrice: null },
      },
    }),
  ).toBe('8.5折 · 共11个SKU规则');
  expect(
    discountProductCount({ ...row, discountOverview: { ruleCount: 0, productCount: 0 } }),
  ).toBe('0件商品');
  expect(
    discountRuleOverview({ ...row, discountOverview: { ruleCount: 0, productCount: 0 } }),
  ).toBe('无规则');
  expect(discountProductCount(row)).toBe('未返回商品');
});
