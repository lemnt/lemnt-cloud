import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import CombinationActivityEditPage, {
  combinationEditorValues,
  validateCombinationSchedule,
} from './CombinationActivityEditPage';
import PointActivityEditPage, { pointEditorValues } from './PointActivityEditPage';
import { combinationPayload } from '../api/combinationApi';
import { pointPayload } from '../api/pointApi';
import type { ReactNode } from 'react';
import type { CombinationActivity, PointActivity } from '../types';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

const combination: CombinationActivity = {
  id: '9007199254740993',
  name: '拼团测试',
  spuId: '11',
  spuName: '商品',
  picUrl: null,
  combinationPrice: '9.00',
  totalLimitCount: 10,
  singleLimitCount: 1,
  startTime: '2026-12-20 00:00:00',
  endTime: '2026-12-31 00:00:00',
  userSize: 2,
  virtualGroup: true,
  status: 0,
  limitDuration: 24,
  products: [{ skuId: '9007199254740994', combinationPrice: '9.00' }],
};
const point: PointActivity = {
  id: combination.id,
  spuId: '11',
  spuName: '积分测试商品',
  picUrl: null,
  status: 0,
  remark: null,
  sort: 0,
  stock: 10,
  totalStock: 10,
  point: 100,
  price: '0.00',
  marketPrice: '30.00',
  products: [
    {
      id: '13',
      spuId: '11',
      skuId: '9007199254740994',
      exchangeCount: 1,
      point: 100,
      price: '0.00',
      stock: 10,
    },
  ],
};
function render(node: ReactNode, search = '', status: 0 | 1 = 0) {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  cache.setQueryData(['combination', 'activity', combination.id], { ...combination, status });
  cache.setQueryData(['point', 'activity', point.id], { ...point, status });
  const router = createMemoryRouter([{ path: '/edit', element: node }], {
    initialEntries: [`/edit${search}`],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

it('拼团和积分编辑页深链接分别校验列表及新增/详情权限', () => {
  for (const Page of [CombinationActivityEditPage, PointActivityEditPage]) {
    permissions.clear();
    expect(render(<Page />)).toContain('403');
    permissions.add('mall:promotion:list');
    expect(render(<Page />)).toContain('403');
    expect(render(<Page />, `?id=${combination.id}`)).toContain('403');
    permissions.add('mall:promotion:create');
    expect(render(<Page />)).toContain('选择商品与SKU');
    expect(render(<Page />)).toContain('下一步');
    expect(render(<Page />, '?view=1')).toContain('403');
  }
});

it('详情权限不允许编辑，显式查看或关闭状态下仅显示详情', () => {
  permissions.clear();
  permissions.add('mall:promotion:list');
  permissions.add('mall:promotion:query');
  const search = `?id=${combination.id}`;
  for (const [Page, name] of [
    [CombinationActivityEditPage, '拼团测试'],
    [PointActivityEditPage, '积分测试商品'],
  ] as const) {
    const detail = render(<Page />, search);
    expect(detail).toContain(name);
    expect(detail).not.toContain('下一步');
    permissions.add('mall:promotion:update');
    expect(render(<Page />, search)).toContain('选择商品与SKU');
    expect(render(<Page />, search)).toContain('下一步');
    const explicit = render(<Page />, search + '&view=1');
    expect(explicit).toContain(name);
    expect(explicit).not.toContain('下一步');
    expect(render(<Page />, search, 1)).not.toContain('下一步');
    permissions.delete('mall:promotion:update');
  }
});

it('新增活动不再产生空白 SKU 行，已有活动仍保留选中 SKU', () => {
  expect(combinationEditorValues().products).toEqual([]);
  expect(pointEditorValues().products).toEqual([]);
  expect(combinationEditorValues(combination).products[0]?.skuId).toBe('9007199254740994');
  expect(pointEditorValues(point).products[0]?.skuId).toBe('9007199254740994');
});

it('回填表单保持原 SKU 字符串精度、布尔值及零补差金额', () => {
  const c = combinationEditorValues(combination);
  expect(c.virtualGroup).toBe('true');
  expect(combinationPayload({ ...c, virtualGroup: c.virtualGroup === 'true' }).products).toEqual(
    combination.products,
  );
  expect(pointPayload(pointEditorValues(point)).products).toEqual([
    {
      skuId: '9007199254740994',
      exchangeCount: 1,
      point: 100,
      price: '0.00',
      stock: 10,
      expectedStock: 10,
    },
  ]);
});

it('拼团第一步拒绝倒序活动时间', () => {
  expect(() => validateCombinationSchedule(combinationEditorValues(combination))).not.toThrow();
  expect(() =>
    validateCombinationSchedule({
      startTime: combination.endTime,
      endTime: combination.startTime,
    }),
  ).toThrow('结束时间必须晚于开始时间');
});
