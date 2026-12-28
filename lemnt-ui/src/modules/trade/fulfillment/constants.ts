import type { AfterSaleFilter, OrderListFilter, OrderSummary, StatusCounts } from './types';
export const refundStatusEnum = {
  REQUESTED: { text: '待处理' },
  REJECTED: { text: '已驳回' },
  AWAITING_RETURN: { text: '等待退货' },
  RETURNED: { text: '买家已寄回' },
  WAIT_REFUND: { text: '等待退款' },
  RETURN_REJECTED: { text: '退货已拒收' },
  REFUNDING: { text: '退款处理中' },
  REFUNDED: { text: '已退款' },
  CANCELLED: { text: '会员已取消' },
};
/** 计数未取得时保留占位，仅在成功后把缺少的分组显示为零。 */
export function statusTabItems(labels: Record<string, { text: string }>, data?: StatusCounts) {
  return [
    { key: 'all', label: `全部（${data?.total ?? '—'}）` },
    ...Object.entries(labels).map(([key, value]) => ({
      key,
      label: `${value.text}（${data ? (data.counts[key] ?? 0) : '—'}）`,
    })),
  ];
}
export function canShip(
  row: Pick<OrderSummary, 'deliveryType' | 'status' | 'inventoryConfirmed' | 'activeRefund'>,
) {
  return (
    row.deliveryType !== 2 && row.status === 'PAID' && row.inventoryConfirmed && !row.activeRefund
  );
}
/** 已支付订单按当前阻塞原因提示下一步，不改变查询状态。 */
export function fulfillmentHint(
  row: Pick<OrderSummary, 'status' | 'deliveryType' | 'activeRefund' | 'inventoryConfirmed'>,
) {
  if (row.activeRefund) return '售后处理中';
  if (row.status === 'PAID') {
    if (!row.inventoryConfirmed) return '待确认库存';
    return row.deliveryType === 2 ? '待到店核销' : '待发货';
  }
  if (row.status === 'SHIPPED') return '待收货';
  return row.deliveryType === 2 ? '门店自提' : row.deliveryType === 1 ? '快递配送' : '';
}
export function canRequestRefund(row: Pick<OrderSummary, 'status' | 'activeRefund'>) {
  return row.status === 'PAID' && !row.activeRefund;
}
export const fulfillmentKeys = {
  all: ['trade', 'fulfillment'] as const,
  orders: (query: object) => ['trade', 'fulfillment', 'orders', query] as const,
  orderStatistics: (filter: OrderListFilter) =>
    ['trade', 'fulfillment', 'order-statistics', filter] as const,
  orderStatusCounts: (filter: OrderListFilter) =>
    ['trade', 'fulfillment', 'order-status-counts', filter] as const,
  afterSaleStatusCounts: (filter: AfterSaleFilter) =>
    ['trade', 'fulfillment', 'after-sale-status-counts', filter] as const,
  orderWorkload: ['trade', 'fulfillment', 'order-workload'] as const,
  orderReference: (id?: string) => ['trade', 'fulfillment', 'order-reference', id] as const,
  detail: (no?: string) => ['trade', 'fulfillment', 'detail', no] as const,
  logs: (no: string) => [...fulfillmentKeys.all, 'logs', no] as const,
  refundableItems: (no?: string) => ['trade', 'fulfillment', 'refundable-items', no] as const,
  orderPromotions: (no?: string) => ['trade', 'fulfillment', 'order-promotions', no] as const,
  afterSale: (no: string) => [...fulfillmentKeys.all, 'after-sale', no] as const,
  afterSaleLogs: (no: string) => [...fulfillmentKeys.all, 'after-sale-logs', no] as const,
  afterSalePromotions: (no: string) =>
    ['trade', 'fulfillment', 'after-sale-promotions', no] as const,
  refunds: (query: object) => ['trade', 'fulfillment', 'refunds', query] as const,
};

export const benefitStatusLabels = {
  NOT_STARTED: '退款完成后执行',
  PENDING: '处理中',
  SUCCESS: '已完成',
  FAILED: '处理失败，待重试',
  UNKNOWN: '历史未记录',
} as const;
