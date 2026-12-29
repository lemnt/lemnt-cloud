import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { checkoutStatusEnum } from '@/modules/mall/checkout/constants';
import { orderTabs, refundStatusEnum } from '../constants';
import type { OrderSummary, RefundStatus } from '../types';

const labels = { ...checkoutStatusEnum, ...orderTabs, ...refundStatusEnum };
const tones = {
  RESERVING: 'processing',
  PENDING_PAYMENT: 'warning',
  PAID: 'warning',
  AWAITING_SHIPMENT: 'warning',
  AWAITING_PICKUP: 'warning',
  AWAITING_COMMENT: 'processing',
  FINISHED: 'success',
  SHIPPED: 'processing',
  COMPLETED: 'success',
  CLOSED: 'default',
  REFUNDED: 'success',
  REQUESTED: 'warning',
  REJECTED: 'error',
  AWAITING_RETURN: 'processing',
  RETURNED: 'warning',
  WAIT_REFUND: 'warning',
  RETURN_REJECTED: 'error',
  REFUNDING: 'processing',
  CANCELLED: 'default',
} as const;

/** 同一状态在列表、快捷预览和详情中使用相同的标签。 */
export function FulfillmentStatus({
  status,
}: {
  status: OrderSummary['status'] | keyof typeof orderTabs | RefundStatus;
}) {
  return <AdminStateTag tone={tones[status]}>{labels[status].text}</AdminStateTag>;
}

/** 售后标签独立于履约状态，部分退款仍保留原订单进度。 */
export function OrderStatus({
  order,
}: {
  order: Pick<OrderSummary, 'status' | 'displayStatus' | 'activeRefund' | 'partialRefund'>;
}) {
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 4 }}>
      <FulfillmentStatus status={order.displayStatus ?? order.status} />
      {order.activeRefund && <AdminStateTag tone="warning">售后处理中</AdminStateTag>}
      {order.partialRefund && <AdminStateTag tone="processing">部分退款</AdminStateTag>}
    </span>
  );
}
