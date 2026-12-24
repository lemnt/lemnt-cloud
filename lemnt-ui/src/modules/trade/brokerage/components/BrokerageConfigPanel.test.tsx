import { expect, it } from 'vitest';
import type { TradeConfig } from '@/modules/trade/config/api/tradeConfigApi';
import { applyBrokerageConfig, brokerageConfigValues } from './BrokerageConfigPanel';

const snapshot: TradeConfig = {
  id: '1',
  afterSaleRefundReasons: ['保持'],
  afterSaleReturnReasons: ['不覆盖'],
  deliveryExpressFreeEnabled: true,
  deliveryExpressFreePrice: 12345,
  deliveryPickUpEnabled: true,
  brokerageEnabled: false,
  brokerageEnabledCondition: 2,
  brokerageBindMode: 3,
  brokeragePosterUrls: ['https://example.test/poster'],
  brokerageFirstPercent: 7,
  brokerageSecondPercent: 3,
  brokerageWithdrawMinPrice: 30001,
  brokerageWithdrawFeePercent: 2,
  brokerageFrozenDays: 11,
  brokerageWithdrawTypes: [1, 6],
};

it('分销设置按准确整数分金额提交，保留最新无关配置及历史编号', () => {
  const latest = { ...snapshot, deliveryExpressFreePrice: 54321 };
  const values = brokerageConfigValues(snapshot);
  expect(values.withdrawMin).toBe('300.01');
  const payload = applyBrokerageConfig(latest, snapshot, { ...values, withdrawMin: '123.45' });
  expect(payload.brokerageWithdrawMinPrice).toBe(12345);
  expect(payload.deliveryExpressFreePrice).toBe(54321);
  expect(payload.brokerageWithdrawTypes).toEqual([1, 6]);
  expect(payload.afterSaleRefundReasons).toEqual(['保持']);
  expect(payload.deliveryPickUpEnabled).toBe(true);
});

it('拒绝覆盖已修改分销配置、超额返佣比例和新增未接入的提现渠道', () => {
  const values = brokerageConfigValues(snapshot);
  expect(() =>
    applyBrokerageConfig({ ...snapshot, brokerageFirstPercent: 9 }, snapshot, values),
  ).toThrow('其他操作修改');
  expect(() =>
    applyBrokerageConfig(snapshot, snapshot, { ...values, firstPercent: 99, secondPercent: 2 }),
  ).toThrow('不能超过100%');
  expect(() =>
    applyBrokerageConfig(snapshot, snapshot, { ...values, withdrawTypes: [1, 5, 6] }),
  ).toThrow('尚未接入');
});
