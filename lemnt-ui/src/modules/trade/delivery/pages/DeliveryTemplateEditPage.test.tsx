import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import DeliveryTemplateEditPage from './DeliveryTemplateEditPage';
import type { Template } from '../api/deliveryApi';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
const template: Template = {
  id: '9007199254740993',
  name: '测试运费',
  sort: 0,
  chargeMode: 1,
  charges: [
    {
      id: '9007199254740994',
      areaIds: [1],
      startCount: '1',
      startPrice: '2.00',
      extraCount: '1',
      extraPrice: '1.00',
    },
  ],
  frees: [{ id: '9007199254740995', areaIds: [2], freeCount: 2, freePrice: '100.00' }],
};

function render(search = '') {
  const cache = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  cache.setQueryData(['trade:delivery-template', 'detail', template.id], template);
  cache.setQueryData(
    ['areas'],
    [
      { id: 1, name: '地区一', children: [] },
      { id: 2, name: '地区二', children: [] },
    ],
  );
  const router = createMemoryRouter([{ path: '/edit', element: <DeliveryTemplateEditPage /> }], {
    initialEntries: ['/edit' + search],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

beforeEach(() => permissions.clear());

it('直接打开运费编辑页仍需要列表、查询或新增权限', () => {
  expect(render()).toContain('403');
  permissions.add('trade:delivery-template:list');
  expect(render()).toContain('403');
  expect(render('?id=' + template.id)).toContain('403');
  permissions.add('trade:delivery-template:create');
  expect(render()).toContain('新增运费模板');
  expect(render('?view=1')).toContain('403');
  expect(render('?id=' + template.id)).toContain('403');
});

it('只有详情权限时不能编辑或增加/删除规则，且可返回列表', () => {
  permissions.add('trade:delivery-template:list');
  permissions.add('trade:delivery-template:query');
  const query = '?id=' + template.id;
  const detail = render(query);
  expect(detail).toContain('查看运费模板');
  expect(detail).toContain('返回列表');
  expect(detail).not.toContain('添加计费区域');
  expect(detail).not.toContain('添加包邮区域');
  expect(detail).not.toContain('<input');
  expect(detail).not.toContain('<form');
  expect(detail).not.toContain('重置');
  for (const text of [
    template.id,
    template.name,
    '9007199254740994',
    '9007199254740995',
    '地区一（1）',
    '地区二（2）',
    '首量（件）',
    '2.00',
    '100.00',
  ])
    expect(detail).toContain(text);
  permissions.add('trade:delivery-template:update');
  expect(render(query)).toContain('编辑运费模板');
  const editor = render(query);
  for (const text of ['添加计费区域', '添加包邮区域', '下一步', '区域运费', '包邮规则'])
    expect(editor).toContain(text);
  expect(editor).toContain('计费区域 1 首量（件）');
  expect(editor).toContain('包邮区域 1 包邮金额门槛（元）');
  expect(render(query + '&view=1')).not.toContain('添加计费区域');
});
