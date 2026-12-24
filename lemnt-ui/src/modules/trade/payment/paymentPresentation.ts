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
