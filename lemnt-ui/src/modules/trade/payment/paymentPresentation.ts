import type { AdminTableStatusTabs } from '@/shared/components/AdminProTable';

export const paymentStates = { WAITING: '待支付', SUCCESS: '支付成功', CLOSED: '已关闭' };
export const paymentOrderStates = {
  ...paymentStates,
  SUCCESS: '已收款',
  RECONCILE_REQUIRED: '待对账',
};
export const refundStates = { WAITING: '退款处理中', SUCCESS: '退款成功', FAILED: '退款失败' };

export const rechargeStatusEnum = {
  PENDING: '待支付',
  PAID: '已到账',
  REFUNDING: '退款中',
  REFUNDED: '已退款',
} as const;

/** 使用各交易服务现有的状态枚举，按服务端分页筛选，不虚构全量统计。 */
export function transactionStatusTabs<T extends string>(
  states: Record<T, string>,
  status: T | undefined,
  change: (status: T | undefined) => void,
): AdminTableStatusTabs {
  return {
    activeKey: status ?? 'all',
    items: [
      { key: 'all', label: '全部' },
      ...Object.entries<string>(states).map(([key, label]) => ({ key, label })),
    ],
    onChange: (key) => change(Object.hasOwn(states, key) ? (key as T) : undefined),
  };
}
