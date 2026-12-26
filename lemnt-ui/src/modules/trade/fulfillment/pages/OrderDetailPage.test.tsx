import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import OrderDetailPage from './OrderDetailPage';
import { fulfillmentKeys } from '../constants';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
function render(search = '?orderNo=TR1', reference?: { orderId: string; orderNo: string }) {
  const cache = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  if (reference)
    cache.setQueryData(fulfillmentKeys.orderReference('9223372036854775807'), reference);
  cache.setQueryData(fulfillmentKeys.detail('TR1'), {
    orderNo: 'TR1',
    memberId: '9007199254740993',
    totalAmount: '9007199254740991.99',
    status: 'PAID',
    inventoryConfirmed: true,
    activeRefund: false,
    items: [
      {
        orderItemId: '9007199254740994',
        productId: '9007199254740995',
        productCode: 'sku-code',
        productName: '测试商品',
        unitPrice: '1.29',
        quantity: 1,
        lineAmount: '1.29',
      },
    ],
    shipment: null,
  });
  cache.setQueryData([...fulfillmentKeys.all, 'remark', 'TR1'], '真实备注');
  cache.setQueryData(fulfillmentKeys.refunds({ orderNo: 'TR1', pageNum: 1, pageSize: 20 }), {
    records: [],
    total: 0,
  });
  const router = createMemoryRouter([{ path: '/detail', element: <OrderDetailPage /> }], {
    initialEntries: ['/detail' + search],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}
it('独立订单详情深链需要列表与查询权限，不能泄露资料', () => {
  permissions.clear();
  expect(render()).toContain('403');
  permissions.add('trade:fulfillment:list');
  expect(render()).toContain('403');
  permissions.add('trade:fulfillment:query');
  expect(render('?orderNo=')).toContain('404');
  const html = render();
  for (const text of [
    'TR1',
    '9007199254740993',
    '9007199254740994',
    '9007199254740995',
    '9007199254740991.99',
    '操作记录',
  ])
    expect(html).toContain(text);
  expect(html).not.toContain('真实备注');
  expect(html).not.toContain('关联售后');
  permissions.add('trade:order:query');
  permissions.add('trade:after-sale:list');
  expect(render()).toContain('真实备注');
  expect(render()).toContain('关联售后');
  expect(render()).not.toContain('修改备注');
  permissions.add('trade:order:remark');
  expect(render()).toContain('修改备注');
});

it('订单主键独立深链解析真实单号，拒绝歧义、错误编号及未授权请求', () => {
  const id = '9223372036854775807';
  const search = '?orderId=' + id;
  permissions.clear();
  expect(render(search, { orderId: id, orderNo: 'TR1' })).toContain('403');
  permissions.add('trade:fulfillment:list');
  permissions.add('trade:fulfillment:query');
  expect(render(search, { orderId: id, orderNo: 'TR1' })).toContain('9007199254740993');
  for (const invalid of [
    '?orderId=0',
    '?orderId=1e3',
    '?orderId=9223372036854775808',
    search + '&orderNo=TR1',
    search + '&orderId=1',
    '?orderNo=TR1&orderNo=TR2',
  ]) {
    const html = render(invalid, { orderId: id, orderNo: 'TR1' });
    expect(html).toContain('订单编号不合法');
    expect(html).not.toContain('9007199254740993');
  }
  for (const reference of [
    { orderId: '1', orderNo: 'TR1' },
    { orderId: id, orderNo: '../TR1' },
  ]) {
    const html = render(search, reference);
    expect(html).toContain('返回的订单编号不合法');
    expect(html).not.toContain('9007199254740993');
  }
});
it('调价文本按分精确归一，不经浮点计算', async () => {
  const { normalizeOrderPrice } = await import('./OrderFulfillmentPage');
  expect(normalizeOrderPrice('0.29')).toBe('0.29');
  expect(normalizeOrderPrice('1.2')).toBe('1.20');
  expect(normalizeOrderPrice('1')).toBe('1.00');
  for (const value of ['-1', '0.00', '0.001', '1e3', '1000000.01'])
    expect(() => normalizeOrderPrice(value)).toThrow();
});
