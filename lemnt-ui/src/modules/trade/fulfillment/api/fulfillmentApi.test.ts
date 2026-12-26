import { beforeEach, expect, it, vi } from 'vitest';
import {
  shipOrder,
  getOrders,
  getOrderPromotions,
  getOrderStatistics,
  orderStatisticsFilter,
  getOrderWorkload,
  getAfterSalePromotions,
  refundAfterSale,
} from './fulfillmentApi';
import { fulfillmentKeys } from '../constants';
const { mockedRequest } = vi.hoisted(() => ({ mockedRequest: vi.fn() }));
vi.mock('@/api/request', () => ({ request: mockedRequest }));
beforeEach(() => mockedRequest.mockReset());
it('订单汇总以精确单号筛选并保留金额原始精度', async () => {
  const data = {
    orderCount: 1,
    orderPayPrice: '9007199254740991.99',
    afterSaleCount: 0,
    afterSalePrice: '0.00',
  };
  mockedRequest.mockResolvedValueOnce({ data });
  expect(await getOrderStatistics(' TR1 ')).toEqual(data);
  expect(mockedRequest).toHaveBeenCalledWith({
    url: '/trade/admin/orders/summary',
    params: { orderNo: 'TR1' },
  });
  mockedRequest.mockResolvedValueOnce({ data: { ...data, orderPayPrice: 1 } });
  await expect(getOrderStatistics()).rejects.toThrow();
});
it('交易待办读取独立汇总并校验四项业务计数', async () => {
  const data = { shipments: 2, pickups: 1, afterSales: 0, withdrawals: 1 };
  mockedRequest.mockResolvedValueOnce({ data });
  expect(await getOrderWorkload()).toEqual(data);
  expect(mockedRequest).toHaveBeenCalledWith({ url: '/trade/admin/orders/workload' });
  mockedRequest.mockResolvedValueOnce({ data: { ...data, withdrawals: -1 } });
  await expect(getOrderWorkload()).rejects.toThrow('整数');
});
const shipment = {
  orderNo: 'TR1',
  requestNo: 'S1',
  carrierCode: 'SF',
  trackingNo: 'T1',
  recipientName: '收件人',
  phone: '13800000000',
  address: '测试地址',
  shippedAt: '2026-10-25 10:00:00',
};
it('发货重试保留同一请求编号与完整载荷，不发送金额或状态', async () => {
  mockedRequest.mockResolvedValue({ data: shipment });
  const data = {
    requestNo: 'S1',
    carrierCode: 'SF',
    trackingNo: 'T1',
    recipientName: '收件人',
    phone: '13800000000',
    address: '测试地址',
  };
  await shipOrder('TR1', data);
  await shipOrder('TR1', data);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/orders/TR1/shipment',
    method: 'POST',
    data,
  });
});

it('售后审批不提交金额和状态，原路退款区分受理、成功与失败', async () => {
  const api = await import('./fulfillmentApi');
  const sale = {
    refundNo: 'RF1',
    orderNo: 'TR1',
    requestNo: 'REQ1',
    memberId: '1',
    paymentNo: 'PAY1',
    amount: '8.50',
    reason: '申请',
    status: 'WAIT_REFUND',
    requestedAt: '2026-10-28 12:00:00',
  };
  mockedRequest.mockResolvedValueOnce({ data: sale });
  await api.agreeAfterSale('RF1');
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/after-sales/RF1/agree',
    method: 'POST',
  });
  for (const status of ['WAITING', 'SUCCESS', 'FAILED']) {
    mockedRequest.mockResolvedValueOnce({ data: { refundNo: 'PR1', status } });
    expect((await api.refundAfterSale('RF1')).status).toBe(status);
    expect(mockedRequest).toHaveBeenLastCalledWith({
      url: '/trade/admin/after-sales/RF1/refund',
      method: 'POST',
    });
  }
  mockedRequest.mockResolvedValueOnce({ data: { refundNo: 'PR1', status: 'REFUNDED' } });
  await expect(api.refundAfterSale('RF1')).rejects.toThrow('退款状态');
});

it('调价与改址只发送业务字段并返回服务端确认', async () => {
  const api = await import('./fulfillmentApi');
  mockedRequest.mockResolvedValue({ data: true });
  await api.adjustOrderPrice('TR1', '88.00');
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/orders/TR1/price-adjustment',
    method: 'POST',
    data: { totalAmount: '88.00' },
  });
  const address = {
    receiverName: '李四',
    receiverMobile: '13900000000',
    receiverAreaId: '110102',
    receiverDetailAddress: '新地址',
  };
  await api.adjustOrderAddress('TR1', address);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/orders/TR1/address',
    method: 'PUT',
    data: address,
  });
});

it('优惠子资源使用原订单与售后路径，保留原包装', async () => {
  mockedRequest.mockResolvedValueOnce({
    data: {
      orderNo: 'TR1',
      snapshotStatus: 'COMPLETE',
      summary: {
        originalAmount: '100.00',
        discountAmount: '20.00',
        deliveryOriginalPrice: '0.00',
        deliveryDiscountPrice: '0.00',
        adjustmentAmount: '0.00',
        payAmount: '80.00',
      },
      promotions: [],
    },
  });
  expect((await getOrderPromotions('TR1')).summary.discountAmount).toBe('20.00');
  expect(mockedRequest).toHaveBeenLastCalledWith({ url: '/trade/admin/orders/TR1/promotions' });
  mockedRequest.mockResolvedValueOnce({
    data: {
      afterSaleNo: 'RF1',
      orderItemId: '11',
      quantity: 1,
      amount: '40.00',
      discountAmount: '10.00',
      deliveryDiscountPrice: '0.00',
      returnUsePoint: 0,
      deductGivePoint: 0,
      ruleVersion: 1,
      snapshotStatus: 'COMPLETE',
      benefitStatus: 'SUCCESS',
      promotions: [],
    },
  });
  expect((await getAfterSalePromotions('RF1')).amount).toBe('40.00');
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/after-sales/RF1/promotions',
  });
});
it('零现金售后没有支付退款编号，不能接受伪造的非零无流水成功', async () => {
  mockedRequest.mockResolvedValueOnce({
    data: {
      refundNo: null,
      afterSaleNo: 'RF1',
      channel: 'NONE',
      amount: '0.00',
      status: 'SUCCESS',
    },
  });
  expect(await refundAfterSale('RF1')).toEqual({ refundNo: null, status: 'SUCCESS' });
  mockedRequest.mockResolvedValueOnce({
    data: {
      refundNo: null,
      afterSaleNo: 'RF1',
      channel: 'NONE',
      amount: '1.00',
      status: 'SUCCESS',
    },
  });
  await expect(refundAfterSale('RF1')).rejects.toThrow();
});

it('后台备注使用独立接口，允许清空且拒绝未确认更新', async () => {
  const api = await import('./fulfillmentApi');
  mockedRequest.mockResolvedValueOnce({ data: { remark: '旧备注' } });
  expect(await api.getOrderRemark('TR1')).toBe('旧备注');
  expect(mockedRequest).toHaveBeenLastCalledWith({ url: '/trade/admin/orders/TR1/remark' });
  mockedRequest.mockResolvedValueOnce({ data: true });
  await api.updateOrderRemark('TR1', '');
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/orders/TR1/remark',
    method: 'PUT',
    data: { remark: '' },
  });
  mockedRequest.mockResolvedValueOnce({ data: false });
  await expect(api.updateOrderRemark('TR1', '新备注')).rejects.toThrow('未确认');
  await expect(api.updateOrderRemark('TR1', 'x'.repeat(501))).rejects.toThrow('500');
});

it('订单日期与大整数会员编号通过真实分页契约发送，不在当前页做假筛选', async () => {
  mockedRequest.mockResolvedValueOnce({ rows: [], total: 0 });
  const params = {
    memberId: '9007199254740993',
    from: '2026-12-01',
    to: '2026-12-24',
    status: 'PAID',
    pageNum: 2,
    pageSize: 20,
  };
  expect(await getOrders(params)).toEqual({ records: [], total: 0 });
  expect(mockedRequest).toHaveBeenCalledWith({ url: '/trade/admin/orders', params });
});

it('订单汇总完整应用列表筛选且分页不改变汇总缓存键或请求', async () => {
  const filter = {
    orderNo: ' TR1 ',
    status: 'PAID',
    memberId: '9223372036854775807',
    from: '2026-12-01',
    to: '2026-12-31',
  };
  const page = { ...filter, pageNum: 3, pageSize: 20 };
  const current = orderStatisticsFilter(page);
  const nextPage = { ...page, pageNum: 4, pageSize: 50 };
  const expected = { ...filter, orderNo: 'TR1' };
  expect(current).toEqual(expected);
  expect(fulfillmentKeys.orderStatistics(current)).toEqual(
    fulfillmentKeys.orderStatistics(orderStatisticsFilter(nextPage)),
  );
  expect(fulfillmentKeys.orderStatistics(current)).not.toEqual(
    fulfillmentKeys.orderStatistics(orderStatisticsFilter({ ...filter, status: 'CLOSED' })),
  );
  mockedRequest.mockResolvedValueOnce({
    data: {
      orderCount: 32,
      orderPayPrice: '9007199254740991.99',
      afterSaleCount: 2,
      afterSalePrice: '0.03',
    },
  });
  expect(await getOrderStatistics(page)).toEqual({
    orderCount: 32,
    orderPayPrice: '9007199254740991.99',
    afterSaleCount: 2,
    afterSalePrice: '0.03',
  });
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/orders/summary',
    params: expected,
  });
});

it('订单运单过滤与汇总一致，状态计数忽略当前状态和分页', async () => {
  const { getOrderStatusCounts, orderStatusCountsFilter } = await import('./fulfillmentApi');
  const q = {
    orderNo: 'TR1',
    memberId: '9223372036854775807',
    from: '2026-12-01',
    to: '2026-12-31',
    trackingNo: ' SF-1 ',
    status: 'PAID',
    pageNum: 9,
    pageSize: 20,
  };
  expect(orderStatisticsFilter(q)).toEqual({
    orderNo: 'TR1',
    memberId: q.memberId,
    from: q.from,
    to: q.to,
    trackingNo: 'SF-1',
    status: 'PAID',
  });
  expect(orderStatusCountsFilter(q)).toEqual({
    orderNo: 'TR1',
    memberId: q.memberId,
    from: q.from,
    to: q.to,
    trackingNo: 'SF-1',
  });
  const data = { total: 4, counts: { PAID: 3, SHIPPED: 1 } };
  mockedRequest.mockResolvedValueOnce({ data });
  expect(await getOrderStatusCounts(q)).toEqual(data);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/orders/status-counts',
    params: { orderNo: 'TR1', memberId: q.memberId, from: q.from, to: q.to, trackingNo: 'SF-1' },
  });
  mockedRequest.mockResolvedValueOnce({ data: { total: 5, counts: data.counts } });
  await expect(getOrderStatusCounts(q)).rejects.toThrow('不一致');
  mockedRequest.mockResolvedValueOnce({ data: { total: 1, counts: { UNKNOWN: 1 } } });
  await expect(getOrderStatusCounts(q)).rejects.toThrow('未知订单状态');
});

it('按订单主键解析真实业务订单号且保持精确长编号，错误响应不能导航', async () => {
  const { getOrderReference } = await import('./fulfillmentApi');
  const orderId = '9223372036854775807';
  const data = { orderId, orderNo: 'TR123' };
  mockedRequest.mockResolvedValue({ data });
  expect(await getOrderReference(orderId)).toEqual(data);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: `/trade/admin/orders/by-id/${orderId}/reference`,
  });
  mockedRequest.mockResolvedValue({ data: { ...data, orderId: '9223372036854775806' } });
  await expect(getOrderReference(orderId)).rejects.toThrow('不匹配');
  mockedRequest.mockResolvedValue({ data: { ...data, orderId: Number.MAX_SAFE_INTEGER + 1 } });
  await expect(getOrderReference(orderId)).rejects.toThrow('精度');
  mockedRequest.mockResolvedValue({ data: null });
  await expect(getOrderReference(orderId)).rejects.toThrow();
  mockedRequest.mockClear();
  for (const id of ['0', '01', '1e3', '9223372036854775808', '1/2']) {
    await expect(getOrderReference(id)).rejects.toThrow('编号');
  }
  expect(mockedRequest).not.toHaveBeenCalled();
});
