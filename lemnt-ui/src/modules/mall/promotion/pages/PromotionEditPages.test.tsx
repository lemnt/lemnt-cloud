import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { RewardActivityEditPage, DiscountActivityEditPage } from './ActivityEditPage';
import SeckillActivityEditPage from './SeckillActivityEditPage';
import { activityEditorValues } from '../components/ActivityForm';
import { rewardPayload, discountPayload } from '../api/promotionApi';
import type { ReactNode } from 'react';
import type { DiscountActivity, RewardActivity, SeckillActivity } from '../types';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

const reward: RewardActivity = {
  id: '9007199254740993',
  name: '满减测试',
  status: 0,
  startTime: '2026-12-20 00:00:00',
  endTime: '2026-12-31 00:00:00',
  remark: null,
  conditionType: 'PRICE',
  productScope: 'ALL',
  productScopeValues: [],
  rules: [
    {
      limit: '100',
      discountPrice: '10',
      freeDelivery: true,
      point: 3,
      giveCouponTemplateCounts: { '7': 2 },
    },
  ],
};
const discount: DiscountActivity = {
  id: reward.id,
  name: '折扣测试',
  status: 0,
  startTime: reward.startTime,
  endTime: reward.endTime,
  remark: null,
  products: [
    {
      spuId: '11',
      skuId: '12',
      discountType: 'PERCENT',
      discountPercent: 8000,
      discountPrice: null,
    },
  ],
};
const seckill: SeckillActivity = {
  id: reward.id,
  spuId: '11',
  spuName: '商品',
  picUrl: null,
  seckillPrice: '9',
  name: '秒杀测试',
  status: 1,
  remark: null,
  startTime: reward.startTime,
  endTime: reward.endTime,
  sort: 0,
  configIds: ['1'],
  totalLimitCount: 1,
  singleLimitCount: 1,
  stock: 2,
  totalStock: 2,
  products: [],
};

function render(node: ReactNode, search = '', status: 0 | 1 = 0) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  cache.setQueryData(['promotion', 'reward', 'detail', reward.id], { ...reward, status });
  cache.setQueryData(['promotion', 'discount', 'detail', discount.id], { ...discount, status });
  cache.setQueryData(['seckill', 'activity', seckill.id], { ...seckill, status });
  cache.setQueryData(['seckill', 'config', 'options'], []);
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

it('直接打开独立编辑页也需要列表及对应操作权限', () => {
  permissions.clear();
  for (const Page of [RewardActivityEditPage, DiscountActivityEditPage, SeckillActivityEditPage]) {
    expect(render(<Page />)).toContain('403');
    permissions.add('mall:promotion:list');
    expect(render(<Page />)).toContain('403');
    expect(render(<Page />, `?id=${reward.id}`)).toContain('403');
    permissions.clear();
  }
});

it('查看权限不允许编辑，已关闭活动即使有修改权限也只读', () => {
  permissions.clear();
  permissions.add('mall:promotion:list');
  permissions.add('mall:promotion:query');
  const search = `?id=${reward.id}`;
  const detail = render(<RewardActivityEditPage />, search);
  expect(detail).toContain('满减测试');
  expect(detail).not.toContain('添加阶梯');
  permissions.add('mall:promotion:update');
  const explicitView = render(<DiscountActivityEditPage />, search + '&view=1');
  expect(explicitView).toContain('折扣测试');
  expect(explicitView).not.toContain('添加商品SKU');
  expect(render(<SeckillActivityEditPage />, search, 1)).toContain('秒杀测试');
  expect(render(<SeckillActivityEditPage />, search, 1)).not.toContain('添加商品SKU');
});

it('原满减送券与折扣字段从编辑回填到请求不会改变语义', () => {
  const rewardValues = activityEditorValues(reward);
  expect(rewardValues.rules?.[0].couponCounts).toBe('7:2');
  expect(rewardPayload(rewardValues).rules[0].giveCouponTemplateCounts).toEqual({ '7': 2 });
  const discountValues = activityEditorValues(discount);
  expect(discountValues.products?.[0].discountRate).toBe('8');
  expect(discountPayload(discountValues).products[0].discountPercent).toBe(8000);
});
