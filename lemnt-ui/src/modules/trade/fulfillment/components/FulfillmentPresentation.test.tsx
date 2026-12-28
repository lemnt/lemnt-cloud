import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { FulfillmentStatus } from './FulfillmentStatus';
import { FulfillmentTimeline } from './FulfillmentTimeline';

it('订单与售后都显示业务状态，区分待退款和退款完成', () => {
  expect(renderToStaticMarkup(<FulfillmentStatus status="PAID" />)).toContain('已支付');
  expect(renderToStaticMarkup(<FulfillmentStatus status="WAIT_REFUND" />)).toContain('等待退款');
  expect(renderToStaticMarkup(<FulfillmentStatus status="REFUNDED" />)).toContain('已退款');
});

it('售后日志最新在前，保留操作人和售后状态，不改变查询缓存顺序', () => {
  const row = {
    id: '1',
    afterSaleId: '5',
    userId: '19',
    userType: 1,
    beforeStatus: null,
    afterStatus: 10,
    operateType: 1,
    content: '提交申请',
    createTime: '2026-11-01 11:00:00',
  };
  const rows = [
    row,
    { ...row, id: '2', userType: 2, content: '审核通过', beforeStatus: 10, afterStatus: 40 },
  ];
  const html = renderToStaticMarkup(
    <FulfillmentTimeline rows={rows} loading={false} states={{ 10: '申请中', 40: '等待退款' }} />,
  );
  expect(html).toContain('会员 19');
  expect(html).toContain('后台用户 19');
  expect(html).toContain('申请中 → 等待退款');
  expect(html).toContain('审核通过');
  expect(html).toContain('提交申请');
  expect(html.indexOf('审核通过')).toBeLessThan(html.indexOf('提交申请'));
  expect(rows[0]).toBe(row);
});
