import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { PickUpStorePage } from './PickUpStorePage';
import PickUpStoreEditPage from './PickUpStoreEditPage';
import { storeFormPayload, storeFormValues } from '../components/PickUpStoreForm';
import type { PickUpStore } from '../api/pickUpApi';
import type { ReactNode } from 'react';
import { pages } from '@/router/routes';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
const store: PickUpStore = {
  id: '9007199254740993',
  name: '测试门店',
  introduction: null,
  phone: '13800000000',
  areaId: '9007199254740994',
  detailAddress: '中心路1号',
  logo: null,
  openingTime: '09:00:00',
  closingTime: '21:00:00',
  latitude: null,
  longitude: null,
  verifyUserIds: ['9007199254740995', '2'],
  status: 0,
};

function render(node: ReactNode, search = '') {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  client.setQueryData(['pickup', 'stores', 'detail', store.id], store);
  client.setQueryData(['pickup', 'stores', 'page', {}, { pageNum: 1, pageSize: 20 }], {
    records: [store],
    total: 1,
  });
  const router = createMemoryRouter([{ path: '/edit', element: node }], {
    initialEntries: [`/edit${search}`],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

it('没有门店列表权限时拒绝', () => {
  permissions.clear();
  expect(render(<PickUpStorePage />)).toContain('没有自提门店权限');
});

it('独立门店编辑页校验列表与操作权限', () => {
  permissions.clear();
  expect(render(<PickUpStoreEditPage />)).toContain('403');
  permissions.add('trade:pick-up-store:list');
  expect(render(<PickUpStoreEditPage />)).toContain('403');
  permissions.add('trade:pick-up-store:update');
  expect(render(<PickUpStoreEditPage />, `?id=${store.id}`)).toContain('403');
  permissions.add('trade:pick-up-store:query');
  expect(render(<PickUpStoreEditPage />, `?id=${store.id}`)).toContain('编辑门店');
  permissions.delete('trade:pick-up-store:update');
  expect(render(<PickUpStoreEditPage />, `?id=${store.id}`)).toContain('查看门店');
  permissions.add('trade:pick-up-store:create');
  expect(render(<PickUpStoreEditPage />)).toContain('新增门店');
  expect(render(<PickUpStoreEditPage />, '?id=')).toContain('编号不合法');
});

it('门店表单保留管理员和地区长整型编号', () => {
  const { id, ...values } = store;
  expect(id).toBe('9007199254740993');
  expect(storeFormPayload(storeFormValues(store))).toEqual(values);
  expect(
    storeFormPayload({ ...storeFormValues(store), verifyUserIds: '  ,  ' }).verifyUserIds,
  ).toEqual([]);
});

it('自提门店页面已注册路由', () => {
  expect(pages['trade/pick-up-store/index']).toBeDefined();
});

it('门店名称只在具有查询权限时链接到已有只读详情', () => {
  permissions.clear();
  permissions.add('trade:pick-up-store:list');
  expect(render(<PickUpStorePage />)).toContain('测试门店');
  expect(render(<PickUpStorePage />)).not.toContain('aria-label="查看详情：测试门店"');
  permissions.add('trade:pick-up-store:query');
  const html = render(<PickUpStorePage />);
  expect(html).toContain('aria-label="查看详情：测试门店"');
  expect(html).not.toContain('>详情<');
  expect(html).not.toContain('>编辑<');
});

it('门店列表采用紧凑列布局，独立核销入口受真实业务权限限制', () => {
  permissions.clear();
  permissions.add('trade:pick-up-store:list');
  const html = render(<PickUpStorePage />);
  expect(html).toContain('admin-operations-table');
  expect(html).toContain(store.id);
  expect(html).toContain('2 人');
  expect(html).not.toContain('确认核销');
  expect(html).not.toContain('设置自提订单');
  permissions.add('trade:fulfillment:query');
  expect(render(<PickUpStorePage />)).toContain('确认核销');
  permissions.add('trade:fulfillment:update');
  expect(render(<PickUpStorePage />)).toContain('设置自提订单');
});

it('核销店员输入保持长整型精度，拒绝重复、超额及无效编号', async () => {
  const { parseClerkIds } = await import('../components/PickUpStoreForm');
  expect(parseClerkIds(' 9223372036854775807, 9007199254740993 ')).toEqual([
    '9223372036854775807',
    '9007199254740993',
  ]);
  expect(() => parseClerkIds('2,2')).toThrow('重复');
  expect(() => parseClerkIds('9223372036854775808')).toThrow('正整数');
  expect(() => parseClerkIds(Array.from({ length: 21 }, (_, i) => i + 1).join(','))).toThrow(
    '20人',
  );
  expect(parseClerkIds('')).toEqual([]);
});
