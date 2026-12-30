import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import BargainActivityEditPage, {
  bargainEditorValues,
  bargainStepValues,
} from './BargainActivityEditPage';
import { bargainPayload, validateBargainBasics } from '../api/bargainApi';
import type { BargainActivity } from '../types';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

const activity: BargainActivity = {
  id: '9007199254740993',
  name: '砍价测试',
  spuId: '9007199254740994',
  spuName: '测试商品',
  picUrl: null,
  skuPrice: '12.00',
  skuId: '9007199254740995',
  status: 0,
  startTime: '2026-12-20 00:00:00',
  endTime: '2026-12-31 00:00:00',
  bargainFirstPrice: '10.00',
  bargainMinPrice: '8.00',
  stock: 5,
  totalStock: 5,
  helpMaxCount: 3,
  bargainCount: 1,
  totalLimitCount: 1,
  randomMinPrice: '0.10',
  randomMaxPrice: '2.00',
  successCount: 0,
};

function render(search = '', status: 0 | 1 = 0) {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  cache.setQueryData(['bargain', 'activity', activity.id], { ...activity, status });
  const router = createMemoryRouter(
    [{ path: '/mall/promotion/bargain-activity/edit', element: <BargainActivityEditPage /> }],
    { initialEntries: ['/mall/promotion/bargain-activity/edit' + search] },
  );
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

it('砍价独立页分别校验列表、新增与详情权限，并保留单SKU分步表单', () => {
  permissions.clear();
  expect(render()).toContain('403');
  permissions.add('mall:promotion:list');
  expect(render()).toContain('403');
  expect(render('?id=' + activity.id)).toContain('403');
  permissions.add('mall:promotion:create');
  const create = render();
  expect(create).toContain('选择商品与规格');
  expect(create).toContain('仅绑定一个商品的一个已有 SKU');
  expect(create).toContain('砍价、助力与库存规则');
  expect(create).not.toContain('添加商品SKU');
  expect(render('?view=1')).toContain('403');
});

it('仅查询、显式查看及关闭活动均展示只读详情', () => {
  permissions.clear();
  permissions.add('mall:promotion:list');
  permissions.add('mall:promotion:query');
  const search = '?id=' + activity.id;
  for (const html of [render(search), render(search + '&view=1'), render(search, 1)]) {
    expect(html).toContain('砍价测试');
    expect(html).toContain(activity.skuId);
    expect(html).not.toContain('下一步');
  }
  permissions.add('mall:promotion:update');
  expect(render(search)).toContain('选择商品与规格');
  expect(render(search, 1)).not.toContain('下一步');
  expect(render(search + '&view=1')).not.toContain('下一步');
});

it('回填和提交保留单个雪花 SKU、两位小数及后端时间格式', () => {
  const values = bargainEditorValues(activity);
  const payload = bargainPayload(values);
  expect(payload.expectedStock).toBe(activity.stock);
  expect(bargainPayload({ ...values, stock: 0 }).stock).toBe(0);
  expect(() => bargainPayload({ ...values, expectedStock: -1 })).toThrow('快照');
  expect(payload.spuId).toBe(activity.spuId);
  expect(payload.skuId).toBe(activity.skuId);
  expect(payload.bargainFirstPrice).toBe('10.00');
  expect(payload.bargainMinPrice).toBe('8.00');
  expect(payload.randomMinPrice).toBe('0.10');
  expect(payload.startTime).toBe(activity.startTime);
  expect(payload).not.toHaveProperty('products');
  expect(() => validateBargainBasics({ ...values, endTime: values.startTime })).toThrow('结束时间');
  const raw = {
    ...values,
    startTime: { format: () => activity.startTime },
    endTime: { format: () => activity.endTime },
  };
  expect(bargainPayload(bargainStepValues(raw))).toEqual(payload);
});
