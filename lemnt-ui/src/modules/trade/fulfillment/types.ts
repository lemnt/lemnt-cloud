import type { CheckoutStatus, CheckoutItem } from '../../mall/checkout/types';
export interface Page<T> {
  records: T[];
  total: number;
}
export interface OrderListFilter {
  orderNo?: string;
  status?: string;
  memberId?: string;
  from?: string;
  to?: string;
  trackingNo?: string;
  deliveryType?: 1 | 2;
  receiverName?: string;
  receiverMobile?: string;
}
export interface AfterSaleFilter {
  orderNo?: string;
  refundNo?: string;
  memberId?: string;
  from?: string;
  to?: string;
}
export interface AfterSalePageQuery extends AfterSaleFilter {
  status?: string;
  pageNum: number;
  pageSize: number;
}
export interface StatusCounts {
  total: number;
  counts: Record<string, number>;
}
export interface PageQuery extends OrderListFilter {
  pageNum: number;
  pageSize: number;
}
export interface OrderSummary {
  orderNo: string;
  memberId: string;
  totalAmount: string;
  status: CheckoutStatus;
  createTime: string;
  deliveryType?: 1 | 2 | null;
  displayStatus?: CheckoutStatus | keyof typeof import('./constants').orderTabs;
  partialRefund?: boolean;
  activeRefund: boolean;
  carrierCode: string | null;
  trackingNo: string | null;
  shippedAt: string | null;
  receivedAt: string | null;
}
export interface ShipmentRequest {
  requestNo: string;
  carrierCode: string;
  trackingNo: string;
  recipientName?: string;
  phone?: string;
  address?: string;
}

export interface OrderAddressRequest {
  receiverName: string;
  receiverMobile: string;
  receiverAreaId: string;
  receiverDetailAddress: string;
}
export interface Shipment extends ShipmentRequest {
  recipientName: string;
  phone: string;
  address: string;
  orderNo: string;
  shippedAt: string;
  receivedAt: string | null;
}
export interface OrderDetail extends Pick<
  OrderSummary,
  | 'orderNo'
  | 'memberId'
  | 'totalAmount'
  | 'status'
  | 'deliveryType'
  | 'displayStatus'
  | 'partialRefund'
  | 'activeRefund'
> {
  items: CheckoutItem[];
  commentStatus?: boolean | null;
  finishTime?: string | null;
  shipment: Shipment | null;
}
export type RefundStatus =
  | 'REQUESTED'
  | 'REJECTED'
  | 'AWAITING_RETURN'
  | 'RETURNED'
  | 'WAIT_REFUND'
  | 'RETURN_REJECTED'
  | 'REFUNDING'
  | 'REFUNDED'
  | 'CANCELLED';
export interface RefundSpec {
  specId: string | null;
  specName: string;
  specValueId: string | null;
  specValueName: string;
}
export interface RefundRequest {
  skuId?: string | null;
  spuId?: string | null;
  spuName?: string | null;
  specs?: RefundSpec[] | null;
  picUrl?: string | null;
  refundNo: string;
  orderNo: string;
  requestNo: string;
  memberId: string;
  paymentNo: string | null;
  amount: string;
  reason: string;
  status: RefundStatus;
  decisionReason: string | null;
  requestedAt: string;
  decidedAt: string | null;
  id?: string | null;
  orderId?: string | null;
  orderItemId?: string | null;
  quantity?: number | null;
  type?: 'REFUND_ONLY' | 'RETURN_REFUND' | null;
  returnCarrierCode?: string | null;
  returnTrackingNo?: string | null;
  returnShippedAt?: string | null;
  returnReceivedAt?: string | null;
  refundTime?: string | null;
}
export interface RefundCreateRequest {
  requestNo: string;
  reason: string;
}

/** 订单操作日志，状态编号与源项目一致。 */
export interface OrderLog {
  id: string;
  userId: string;
  userType: number;
  orderId: string;
  beforeStatus: number | null;
  afterStatus: number;
  operateType: number;
  content: string;
  createTime: string;
}

/** 售后日志使用独立关联主键与源状态。 */
export interface AfterSaleLog {
  id: string;
  userId: string;
  userType: number;
  afterSaleId: string;
  beforeStatus: number | null;
  afterStatus: number;
  operateType: number;
  content: string;
  createTime: string;
}

/** 订单快照的金额为元，两位小数字符串；历史未知保持null。 */
export type PricingSnapshotStatus = 'COMPLETE' | 'LEGACY_PARTIAL';
export type BenefitStatus = 'NOT_STARTED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'UNKNOWN';
export interface PromotionAllocation {
  orderItemId: string;
  discountAmount: string | null;
  deliveryDiscountPrice: string | null;
  usePoint: string | null;
  givePoint: string | null;
}
export interface OrderPromotionDetail {
  orderNo: string;
  snapshotStatus: PricingSnapshotStatus;
  summary: {
    originalAmount: string | null;
    discountAmount: string | null;
    deliveryOriginalPrice: string | null;
    deliveryDiscountPrice: string | null;
    adjustmentAmount: string | null;
    payAmount: string;
  };
  promotions: {
    promotionType: string;
    promotionName: string | null;
    discountAmount: string | null;
    deliveryDiscountPrice: string | null;
    usePoint: string | null;
    givePoint: string | null;
    giveCouponTemplateCounts: Record<string, number> | null;
    items: PromotionAllocation[];
  }[];
}
export interface AfterSalePromotionDetail {
  afterSaleNo: string;
  orderItemId: string | null;
  quantity: number | null;
  amount: string;
  discountAmount: string | null;
  deliveryDiscountPrice: string | null;
  returnUsePoint: string | null;
  deductGivePoint: string | null;
  ruleVersion: number | null;
  snapshotStatus: PricingSnapshotStatus;
  benefitStatus: BenefitStatus;
  promotions: {
    promotionType: string;
    promotionName: string | null;
    discountAmount: string | null;
    deliveryDiscountPrice: string | null;
    returnUsePoint: string | null;
    deductGivePoint: string | null;
  }[];
}

/** 服务端已考虑同订单处理中退单的可申请额度。 */
export interface OrderRefundableItem {
  orderItemId: string;
  quantity: number;
  refundedQuantity: number | null;
  refundableQuantity: number;
  refundableAmount: string;
}
