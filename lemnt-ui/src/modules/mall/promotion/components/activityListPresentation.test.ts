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
