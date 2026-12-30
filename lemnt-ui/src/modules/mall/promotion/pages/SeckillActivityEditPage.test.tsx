import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import SeckillActivityEditPage, {
  seckillEditorValues,
  validateSeckillSchedule,
} from './SeckillActivityEditPage';
import { activityPayload } from '../api/seckillApi';
import type { SeckillActivity, SeckillConfig } from '../types';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

const config: SeckillConfig = {
  id: '9007199254740995',
  name: '晚间时段',
  startTime: '19:00:00',
  endTime: '20:00:00',
  sliderPicUrls: [],
  status: 0,
  activityCount: 0,
};

const loaded: SeckillActivity = {
  id: '9007199254740993',
  spuId: '9007199254740994',
  spuName: '测试商品',
  picUrl: null,
  name: '秒杀测试',
  status: 0,
  remark: '测试备注',
  startTime: '2026-12-24 00:00:00',
  endTime: '2026-12-31 00:00:00',
  sort: 3,
  configIds: [config.id],
  totalLimitCount: 10,
  singleLimitCount: 1,
  stock: 7,
  totalStock: 7,
  seckillPrice: '9007199254740993.01',
  products: [
    {
      id: '9007199254740996',
      spuId: '9007199254740994',
      skuId: '9007199254740997',
      seckillPrice: '9007199254740993.01',
      stock: 7,
      activityStartTime: '2026-12-24 00:00:00',
      activityEndTime: '2026-12-31 00:00:00',
    },
  ],
};

beforeEach(() => permissions.clear());

function render(search = '') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(['seckill', 'config', 'options'], [config]);
  client.setQueryData(['seckill', 'activity', loaded.id], loaded);
  const router = createMemoryRouter([{ path: '/edit', element: <SeckillActivityEditPage /> }], {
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

it('新增秒杀活动从空的SKU选择开始，不再创建虚拟的空白行', () => {
  expect(seckillEditorValues().products).toEqual([]);
  permissions.add('mall:promotion:list');
  permissions.add('mall:promotion:create');
  permissions.add('mall:promotion:query');
  permissions.add('product:spu:list');
  permissions.add('product:spu:query');
  const html = render();
  expect(html).toContain('基本信息');
  expect(html).toContain('商品与SKU');
  expect(html).toContain('时段与秒杀规则');
  expect(html).toContain('下一步');
});

it('原秒杀SKU、长整型编号、金额与时段回填后按原接口格式提交', () => {
  const values = seckillEditorValues(loaded);
  const payload = activityPayload(values);
  expect(payload).toEqual({
    name: loaded.name,
    spuId: loaded.spuId,
    remark: loaded.remark,
    startTime: loaded.startTime,
    endTime: loaded.endTime,
    sort: loaded.sort,
    configIds: loaded.configIds,
    totalLimitCount: loaded.totalLimitCount,
    singleLimitCount: loaded.singleLimitCount,
    products: [
      {
        skuId: loaded.products[0].skuId,
        seckillPrice: '9007199254740993.01',
        stock: 7,
        expectedStock: 7,
      },
    ],
  });
});

it('第一步拒绝倒序或相等的活动区间', () => {
  expect(() =>
    validateSeckillSchedule({ startTime: loaded.startTime, endTime: loaded.endTime }),
  ).not.toThrow();
  expect(() =>
    validateSeckillSchedule({ startTime: loaded.endTime, endTime: loaded.startTime }),
  ).toThrow('结束时间必须晚于开始时间');
  expect(() =>
    validateSeckillSchedule({ startTime: loaded.startTime, endTime: loaded.startTime }),
  ).toThrow('结束时间必须晚于开始时间');
  expect(() =>
    validateSeckillSchedule({
      startTime: { valueOf: () => 1000 },
      endTime: { valueOf: () => 2000 },
    }),
  ).not.toThrow();
});

it('直接进入查看模式仍为只读详情，不进入分步编辑', () => {
  permissions.add('mall:promotion:list');
  permissions.add('mall:promotion:query');
  permissions.add('mall:promotion:update');
  const html = render(`?id=${loaded.id}&view=1`);
  expect(html).toContain('秒杀测试');
  expect(html).toContain('晚间时段');
  expect(html).not.toContain('下一步');
});
