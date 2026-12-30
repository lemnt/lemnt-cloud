import { request } from '@/api/request';
import {
  decodePage,
  decodeOrder,
  decodeOrderReference,
  decodeOrderStatistics,
  decodeAfterSaleSummary,
  decodeAfterSaleStatusCounts,
  decodeOrderStatusCounts,
  decodeOrderWorkload,
  decodeDetail,
  decodeShipment,
  decodeRefund,
  decodeOrderLog,
  decodeAfterSaleLog,
  decodeOrderPromotions,
  decodeAfterSalePromotions,
  decodeRefundableItems,
} from '../fulfillmentDecoders';
import { positiveId } from '@/modules/mall/checkout/checkoutDecoders';
import type {
  AfterSaleFilter,
  AfterSalePageQuery,
  OrderAddressRequest,
  OrderListFilter,
  PageQuery,
  ShipmentRequest,
} from '../types';
const orderPath = (no: string) => `/trade/admin/orders/${encodeURIComponent(no)}`;
/** 收件快照只进只读请求体，普通筛选仍用原 GET。 */
function orderRead(path: '' | '/summary' | '/status-counts', query: OrderListFilter | PageQuery) {
  const { receiverName, receiverMobile, ...filter } = query;
  if (receiverName || receiverMobile)
    return request<unknown>({
      url: '/trade/admin/orders/contact-search' + path,
      method: 'POST',
      data: { filter, receiverName, receiverMobile },
    });
  return request<unknown>({ url: '/trade/admin/orders' + path, params: filter });
}
export async function getOrders(params: PageQuery) {
  return decodePage(await orderRead('', params), decodeOrder);
}
/** 汇总与列表共用筛选字段，不包含分页。保留单号旧调用。 */
export function orderStatisticsFilter(query: OrderListFilter): OrderListFilter {
  const {
    orderNo,
    status,
    memberId,
    from,
    to,
    trackingNo,
    deliveryType,
    receiverName,
    receiverMobile,
  } = query;
  return {
    ...(orderNo?.trim() ? { orderNo: orderNo.trim() } : {}),
    ...(status ? { status } : {}),
    ...(memberId ? { memberId } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(deliveryType ? { deliveryType } : {}),
    ...(receiverName?.trim() ? { receiverName: receiverName.trim() } : {}),
    ...(receiverMobile?.trim() ? { receiverMobile: receiverMobile.trim() } : {}),
    ...(trackingNo?.trim() ? { trackingNo: trackingNo.trim() } : {}),
  };
}
export async function getOrderStatistics(filter?: string | OrderListFilter) {
  return decodeOrderStatistics(
    (
      await orderRead(
        '/summary',
        orderStatisticsFilter(typeof filter === 'string' ? { orderNo: filter } : (filter ?? {})),
      )
    ).data,
  );
}
/** 状态页签独立查询：同样的其它筛选，但不受选中状态或页码影响。 */
export function orderStatusCountsFilter(query: OrderListFilter): OrderListFilter {
  return orderStatisticsFilter({ ...query, status: undefined });
}
export async function getOrderStatusCounts(query: OrderListFilter) {
  return decodeOrderStatusCounts(
    (await orderRead('/status-counts', orderStatusCountsFilter(query))).data,
  );
}
/** 待办汇总独立于当前列表筛选。 */
export async function getOrderWorkload() {
  return decodeOrderWorkload(
    (await request<unknown>({ url: '/trade/admin/orders/workload' })).data,
  );
}
export async function getOrderReference(id: string) {
  const orderId = positiveId(id);
  const reference = decodeOrderReference(
    (await request<unknown>({ url: `/trade/admin/orders/by-id/${orderId}/reference` })).data,
  );
  if (reference.orderId !== orderId) throw Error('返回的订单主键不匹配');
  return reference;
}

export async function getOrder(no: string) {
  const detail = decodeDetail((await request<unknown>({ url: orderPath(no) })).data);
  if (detail.orderNo !== no) throw Error('返回的订单编号不匹配');
  return detail;
}
export async function shipOrder(no: string, data: ShipmentRequest) {
  return decodeShipment(
    (await request<unknown>({ url: `${orderPath(no)}/shipment`, method: 'POST', data })).data,
  );
}

/** 待支付订单调价，服务端重分摊商品行实付并写日志。 */
export async function adjustOrderPrice(no: string, totalAmount: string) {
  const result = await request<boolean>({
    url: `${orderPath(no)}/price-adjustment`,
    method: 'POST',
    data: { totalAmount },
  });
  return result.data === true;
}

/** 未发货快递单改址，不重算运费。 */
export async function adjustOrderAddress(no: string, data: OrderAddressRequest) {
  const result = await request<boolean>({ url: `${orderPath(no)}/address`, method: 'PUT', data });
  return result.data === true;
}

/** 售后列表、汇总、页签共享非状态条件；页签不随当前状态或页码变化。 */
export function afterSaleStatusCountsFilter(query: AfterSaleFilter): AfterSaleFilter {
  const { orderNo, refundNo, memberId, from, to } = query;
  return { orderNo, refundNo, memberId, from, to };
}

export async function getAfterSaleStatusCounts(filter: AfterSaleFilter = {}) {
  const response = await request<unknown>({
    url: '/trade/admin/after-sales/status-counts',
    params: afterSaleStatusCountsFilter(filter),
  });
  return decodeAfterSaleStatusCounts(response.data);
}

/** 售后汇总沿用列表条件，跨页统计。 */
export async function getAfterSaleSummary(params: AfterSaleFilter & { status?: string }) {
  return decodeAfterSaleSummary(
    (await request<unknown>({ url: '/trade/admin/after-sales/summary', params })).data,
  );
}
export async function getRefunds(params: AfterSalePageQuery) {
  return decodePage(
    await request<unknown>({ url: '/trade/admin/after-sales', params }),
    decodeRefund,
  );
}
export async function rejectRefund(no: string, reason: string) {
  return decodeRefund(
    (
      await request<unknown>({
        url: `/trade/admin/after-sales/${encodeURIComponent(no)}/reject`,
        method: 'POST',
        data: { reason },
      })
    ).data,
  );
}

/** 查询已提交的订单操作日志。 */
export async function getOrderLogs(no: string) {
  const result = (await request<unknown>({ url: `${orderPath(no)}/logs` })).data;
  if (!Array.isArray(result)) throw new Error('订单日志列表格式不合法');
  return result.map(decodeOrderLog);
}

const afterSalePath = (no: string) => `/trade/admin/after-sales/${encodeURIComponent(no)}`;
/** 售后详情读取持久化事实。 */
export async function getAfterSale(no: string) {
  const value = decodeRefund((await request<unknown>({ url: afterSalePath(no) })).data);
  if (value.refundNo !== no) throw Error('返回的售后单号不匹配');
  return value;
}
/** 同意申请由服务端决定等待退货或退款。 */
export async function agreeAfterSale(no: string) {
  return decodeRefund(
    (await request<unknown>({ url: `${afterSalePath(no)}/agree`, method: 'POST' })).data,
  );
}
/** 确认收到买家寄回商品。 */
export async function receiveAfterSale(no: string) {
  return decodeRefund(
    (await request<unknown>({ url: `${afterSalePath(no)}/receive`, method: 'POST' })).data,
  );
}
/** 拒收原因独立传递，不让前端决定状态。 */
export async function refuseAfterSale(no: string, reason: string) {
  return decodeRefund(
    (
      await request<unknown>({
        url: `${afterSalePath(no)}/refuse`,
        method: 'POST',
        data: { reason },
      })
    ).data,
  );
}
/** 原路退款状态独立于售后状态，不把已受理当作成功。 */
export async function refundAfterSale(no: string) {
  const data = (await request<unknown>({ url: `${afterSalePath(no)}/refund`, method: 'POST' }))
    .data;
  if (!data || typeof data !== 'object') throw new Error('退款响应格式不合法');
  const row = data as Record<string, unknown>;
  if (
    (typeof row.refundNo !== 'string' &&
      !(
        row.refundNo == null &&
        row.channel === 'NONE' &&
        row.amount === '0.00' &&
        row.status === 'SUCCESS' &&
        row.afterSaleNo === no
      )) ||
    !['WAITING', 'SUCCESS', 'FAILED'].includes(String(row.status))
  )
    throw new Error('退款状态不合法');
  return {
    refundNo: typeof row.refundNo === 'string' ? row.refundNo : null,
    status: row.status as 'WAITING' | 'SUCCESS' | 'FAILED',
  };
}
/** 读取后台售后操作日志。 */
export async function getAfterSaleLogs(no: string) {
  const data = (await request<unknown>({ url: `${afterSalePath(no)}/logs` })).data;
  if (!Array.isArray(data)) throw new Error('售后日志列表格式不合法');
  return data.map(decodeAfterSaleLog);
}

/** 查询订单冻结优惠，失败由详情页明确展示。 */
export async function getOrderPromotions(no: string) {
  return decodeOrderPromotions(
    (await request<unknown>({ url: `${orderPath(no)}/promotions` })).data,
  );
}
/** 查询退单生成时冻结的归因和权益处理结果。 */
export async function getAfterSalePromotions(no: string) {
  return decodeAfterSalePromotions(
    (await request<unknown>({ url: `${afterSalePath(no)}/promotions` })).data,
  );
}

/** 查询订单明细已退及可申请数量；有处理中退单时服务端返回可申请0。 */
export async function getRefundableItems(no: string) {
  return decodeRefundableItems(
    (await request<unknown>({ url: `${orderPath(no)}/after-sale-items` })).data,
  );
}

/** 后台备注独立接口，兼容空字符串清除。 */
export async function getOrderRemark(no: string) {
  const result = (await request<unknown>({ url: orderPath(no) + '/remark' })).data;
  if (
    !result ||
    typeof result !== 'object' ||
    !('remark' in result) ||
    typeof result.remark !== 'string'
  )
    throw new Error('订单备注响应不合法');
  return result.remark;
}
export async function updateOrderRemark(no: string, remark: string) {
  if (typeof remark !== 'string' || remark.length > 500) throw new Error('订单备注最多500字');
  const result = await request<boolean>({
    url: orderPath(no) + '/remark',
    method: 'PUT',
    data: { remark },
  });
  if (result.data !== true) throw new Error('备注更新未确认，请刷新核验');
}
