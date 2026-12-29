import { expect, it } from 'vitest';
import {
  decodePage,
  decodeOrderStatusCounts,
  decodeOrder,
  decodeDetail,
  decodeRefund,
  decodeOrderPromotions,
  decodeAfterSalePromotions,
  decodeRefundableItems,
} from './fulfillmentDecoders';
import { canShip, canRequestRefund } from './constants';
const order = {
  orderNo: 'TR1',
  memberId: '9223372036854775807',
  totalAmount: '17.00',
  status: 'PAID',
  activeRefund: false,
  createTime: '2026-10-25 10:00:00',
};
it('已付款快递单可发货，待处理退款阻止发货', () => {
  const row = decodeOrder(order);
  expect(canShip(row)).toBe(true);
  expect(canRequestRefund(row)).toBe(true);
  expect(canShip({ ...row, activeRefund: true })).toBe(false);
  expect(canRequestRefund({ ...row, status: 'SHIPPED' })).toBe(false);
});
it('精确金额和长ID保持字符串，已发货与完成状态可读取', () => {
  expect(decodeOrder({ ...order, status: 'SHIPPED' }).memberId).toBe(order.memberId);
  expect(decodeDetail({ ...order, status: 'COMPLETED', items: [], shipment: null }).status).toBe(
    'COMPLETED',
  );
  expect(() => decodeOrder({ ...order, totalAmount: 17 })).toThrow();
  expect(() => decodeOrder({ ...order, memberId: Number('9223372036854775807') })).toThrow();
  const refunded = decodeOrder({ ...order, status: 'REFUNDED' });
  expect(refunded.status).toBe('REFUNDED');
  expect(canShip(refunded)).toBe(false);
  expect(canRequestRefund(refunded)).toBe(false);
  expect(() => decodeOrder({ ...order, status: 'UNKNOWN' })).toThrow();
});
it('分页及退款状态不能将未知值误作已退款', () => {
  expect(() => decodePage({ rows: [], total: -1 }, decodeOrder)).toThrow();
  expect(() => decodePage({ rows: null, total: 0 }, decodeOrder)).toThrow();
  const r = {
    refundNo: 'RF1',
    orderNo: 'TR1',
    requestNo: 'R1',
    memberId: 1,
    paymentNo: 'P1',
    amount: '17.00',
    reason: '申请',
    status: 'REQUESTED',
    requestedAt: '2026-10-25 10:00:00',
  };
  expect(decodeRefund(r).status).toBe('REQUESTED');
  expect(decodeRefund({ ...r, status: 'REJECTED' }).status).toBe('REJECTED');
  expect(decodeRefund({ ...r, status: 'REFUNDING' }).status).toBe('REFUNDING');
  expect(decodeRefund({ ...r, status: 'REFUNDED' }).status).toBe('REFUNDED');
  expect(() => decodeRefund({ ...r, status: 'SUCCESS' })).toThrow();
});

it('订单日志保留系统编号0与源状态，并拒绝冒充系统或失真用户编号', async () => {
  const { decodeOrderLog } = await import('./fulfillmentDecoders');
  const source = {
    id: '1',
    userId: 0,
    userType: 0,
    orderId: '2',
    beforeStatus: 0,
    afterStatus: 40,
    operateType: 41,
    content: '系统取消订单',
    createTime: '2026-10-28 12:00:00',
  };
  expect(decodeOrderLog(source).userId).toBe('0');
  expect(decodeOrderLog({ ...source, userId: '9223372036854775807', userType: 2 }).userId).toBe(
    '9223372036854775807',
  );
  expect(() => decodeOrderLog({ ...source, userId: 1 })).toThrow();
  expect(() => decodeOrderLog({ ...source, userType: 1 })).toThrow();
  expect(() => decodeOrderLog({ ...source, afterStatus: 99 })).toThrow();
});

it('售后日志独立使用退款和取消状态，数值主键不能以业务单号替代', async () => {
  const { decodeAfterSaleLog } = await import('./fulfillmentDecoders');
  const row = {
    id: '7',
    afterSaleId: '2',
    userId: 0,
    userType: 0,
    beforeStatus: 40,
    afterStatus: 50,
    operateType: 31,
    content: '退款成功',
    createTime: '2026-10-28 12:00:00',
  };
  expect(decodeAfterSaleLog(row).afterStatus).toBe(50);
  expect(
    decodeAfterSaleLog({ ...row, userId: '1', userType: 1, afterStatus: 61 }).afterSaleId,
  ).toBe('2');
  expect(() => decodeAfterSaleLog({ ...row, afterSaleId: 'RF1' })).toThrow();
  expect(() => decodeAfterSaleLog({ ...row, afterStatus: 0 })).toThrow();
});

it('订单商品快照保留长编号、规格和图片，未知历史不能变成空规格', () => {
  const item = {
    productId: '7',
    productCode: 'SKU',
    productName: '下单商品',
    unitPrice: '17.00',
    quantity: 1,
    lineAmount: '17.00',
  };
  const read = (extra: Record<string, unknown>) =>
    decodeDetail({ ...order, items: [{ ...item, ...extra }] }).items[0];
  expect(read({}).specs).toBeNull();
  expect(read({ specs: {} }).specs).toEqual([]);
  const row = read({
    spuId: '9223372036854775807',
    spuName: '原商品',
    specs: { 颜色: '黑色' },
    picUrl: 'https://example.com/old.png',
  });
  expect(row.spuId).toBe('9223372036854775807');
  expect(row.specs).toEqual([
    { specId: null, specName: '颜色', specValueId: null, specValueName: '黑色' },
  ]);
  expect(row.picUrl).toBe('https://example.com/old.png');
  expect(() => read({ specs: { 颜色: 1 } })).toThrow();
  expect(read({ specs: [] }).specs).toEqual([]);
});

it('完整规格列表保留长编号，部分缺号不能伪装为合法规格', () => {
  const specs = [
    {
      specId: '9223372036854775807',
      specName: '颜色',
      specValueId: '9223372036854775806',
      specValueName: '黑色',
    },
  ];
  const detail = {
    ...order,
    items: [
      {
        productId: '7',
        productCode: 'SKU',
        productName: '旧商品',
        unitPrice: '17.00',
        quantity: 1,
        lineAmount: '17.00',
        specs,
      },
    ],
  };
  expect(decodeDetail(detail).items[0].specs).toEqual(specs);
  expect(() =>
    decodeDetail({
      ...detail,
      items: [{ ...detail.items[0], specs: [{ ...specs[0], specValueId: null }] }],
    }),
  ).toThrow();
  expect(() =>
    decodeDetail({
      ...detail,
      items: [{ ...detail.items[0], specs: [{ ...specs[0], specValueId: 9007199254740992 }] }],
    }),
  ).toThrow();
});
it('履约详情保留真实订单项与评价状态，旧记录不猜测未评价', () => {
  const item = {
    productId: 7,
    productCode: 'SKU',
    productName: '商品',
    unitPrice: '10.00',
    quantity: 1,
    lineAmount: '10.00',
    orderItemId: '9223372036854775807',
    commentStatus: false,
  };
  const detail = decodeDetail({
    ...order,
    status: 'COMPLETED',
    commentStatus: true,
    finishTime: '2026-10-29 10:00:00',
    items: [item],
    shipment: null,
  });
  expect(detail.commentStatus).toBe(true);
  expect(detail.finishTime).toBe('2026-10-29 10:00:00');
  expect(detail.items[0].orderItemId).toBe('9223372036854775807');
  expect(detail.items[0].commentStatus).toBe(false);
  const old = decodeDetail({
    ...order,
    items: [{ ...item, orderItemId: undefined, commentStatus: undefined }],
    shipment: null,
  });
  expect(old.commentStatus).toBeUndefined();
  expect(old.items[0].orderItemId).toBeUndefined();
  expect(old.items[0].commentStatus).toBeUndefined();
  expect(() =>
    decodeDetail({ ...order, items: [{ ...item, commentStatus: 'false' }], shipment: null }),
  ).toThrow();
});

it('优惠快照保留历史未知和有符号调价，长积分不丢精度', () => {
  const value = decodeOrderPromotions({
    orderNo: 'TR1',
    snapshotStatus: 'LEGACY_PARTIAL',
    summary: {
      originalAmount: null,
      discountAmount: null,
      deliveryOriginalPrice: null,
      deliveryDiscountPrice: null,
      adjustmentAmount: '-1.00',
      payAmount: '10.00',
    },
    promotions: [
      {
        promotionType: 'POINT_DEDUCT',
        promotionName: '积分抵扣',
        discountAmount: '2.00',
        deliveryDiscountPrice: '0.00',
        usePoint: '9223372036854775807',
        givePoint: 0,
        giveCouponTemplateCounts: {},
        items: [
          {
            orderItemId: '11',
            discountAmount: '2.00',
            deliveryDiscountPrice: '0.00',
            usePoint: 5,
            givePoint: 0,
          },
        ],
      },
    ],
  });
  expect(value.summary.discountAmount).toBeNull();
  expect(value.summary.adjustmentAmount).toBe('-1.00');
  expect(value.promotions[0].usePoint).toBe('9223372036854775807');
  expect(value.promotions[0].items[0].orderItemId).toBe('11');
});
it('退单应返积分与到账状态分别读取，优惠金额不叠加现金', () => {
  const value = decodeAfterSalePromotions({
    afterSaleNo: 'RF1',
    orderItemId: '11',
    quantity: 1,
    amount: '40.00',
    discountAmount: '10.00',
    deliveryDiscountPrice: '0.00',
    returnUsePoint: 5,
    deductGivePoint: 2,
    ruleVersion: 1,
    snapshotStatus: 'COMPLETE',
    benefitStatus: 'PENDING',
    promotions: [],
  });
  expect(value.amount).toBe('40.00');
  expect(value.discountAmount).toBe('10.00');
  expect(value.benefitStatus).toBe('PENDING');
  expect(value.returnUsePoint).toBe('5');
  expect(() => decodeAfterSalePromotions({ ...value, benefitStatus: 'DONE' })).toThrow();
});

it('已退数量与可申请额度来自服务端，处理中时额度为零且历史未知保留', () => {
  const values = decodeRefundableItems([
    {
      orderItemId: '11',
      quantity: 6,
      refundedQuantity: 2,
      refundableQuantity: 0,
      refundableAmount: '0.00',
    },
  ]);
  expect(values[0].refundedQuantity).toBe(2);
  expect(values[0].refundableQuantity).toBe(0);
  expect(
    decodeRefundableItems([
      {
        orderItemId: '11',
        quantity: 6,
        refundedQuantity: null,
        refundableQuantity: 0,
        refundableAmount: '0.00',
      },
    ])[0].refundedQuantity,
  ).toBeNull();
  expect(() =>
    decodeRefundableItems([
      {
        orderItemId: '11',
        quantity: 6,
        refundedQuantity: 7,
        refundableQuantity: 0,
        refundableAmount: '0.00',
      },
    ]),
  ).toThrow();
});

it('快递与自提按配送方式分流', () => {
  const pickup = decodeOrder({ ...order, deliveryType: 2 });
  expect(canShip(pickup)).toBe(false);
  expect(canShip({ ...pickup, deliveryType: 1 })).toBe(true);
  expect(canShip({ ...pickup, deliveryType: null })).toBe(true);
  expect(() => decodeOrder({ ...order, deliveryType: 3 })).toThrow('未知配送方式');
  expect(canShip(decodeDetail({ ...pickup, items: [], shipment: null }))).toBe(false);
});

it('按履约状态分组，部分退款不覆盖主状态，售后期间暂停发货', () => {
  const row = decodeOrder({
    ...order,
    displayStatus: 'AWAITING_SHIPMENT',
    partialRefund: true,
    activeRefund: true,
  });
  expect(row.status).toBe('PAID');
  expect(row.displayStatus).toBe('AWAITING_SHIPMENT');
  expect(row.partialRefund).toBe(true);
  expect(canShip(row)).toBe(false);
  const counts = {
    AWAITING_SHIPMENT: 2,
    AWAITING_PICKUP: 1,
    AWAITING_COMMENT: 2,
    FINISHED: 3,
    PAID: 1,
    RESERVING: 1,
  };
  expect(decodeOrderStatusCounts({ total: 10, counts }).counts).toEqual(counts);
  expect(() => decodeOrder({ ...order, displayStatus: 'INVALID' })).toThrow();
});
