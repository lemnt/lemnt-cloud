import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { checkoutStatusEnum } from '@/modules/mall/checkout/constants';
import { refundStatusEnum } from '../constants';
import type { OrderSummary, RefundStatus } from '../types';

const labels = { ...checkoutStatusEnum, ...refundStatusEnum };
const tones = {
  RESERVING: 'processing',
  PENDING_PAYMENT: 'warning',
  PAID: 'warning',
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
export function FulfillmentStatus({ status }: { status: OrderSummary['status'] | RefundStatus }) {
  return <AdminStateTag tone={tones[status]}>{labels[status].text}</AdminStateTag>;
}
