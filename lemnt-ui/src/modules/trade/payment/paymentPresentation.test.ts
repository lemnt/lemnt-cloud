import { expect, it, vi } from 'vitest';
import {
  paymentStates,
  rechargeStatusEnum,
  refundStates,
  transactionStatusTabs,
} from './paymentPresentation';

it('支付、退款、充值状态只取各自真实接口枚举，不伪造数量', () => {
  const change = vi.fn();
  const payment = transactionStatusTabs(paymentStates, 'SUCCESS', change);
  expect(payment.activeKey).toBe('SUCCESS');
  expect(payment.items.map((item) => item.key)).toEqual(['all', 'WAITING', 'SUCCESS', 'CLOSED']);
  payment.onChange('WAITING');
  expect(change).toHaveBeenCalledWith('WAITING');
  payment.onChange('all');
  expect(change).toHaveBeenCalledWith(undefined);
  expect(
    transactionStatusTabs(refundStates, undefined, change).items.map((item) => item.key),
  ).toEqual(['all', 'WAITING', 'SUCCESS', 'FAILED']);
  expect(
    transactionStatusTabs(rechargeStatusEnum, 'PAID', change).items.map((item) => item.key),
  ).toEqual(['all', 'PENDING', 'PAID', 'REFUNDING', 'REFUNDED']);
});
