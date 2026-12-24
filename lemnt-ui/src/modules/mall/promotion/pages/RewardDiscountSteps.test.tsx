import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { activityEditorValues } from '../components/ActivityForm';
import { discountPayload } from '../api/promotionApi';
import {
  DiscountActivityEditPage,
  RewardActivityEditPage,
  validateRewardScope,
} from './ActivityEditPage';

const { permissions } = vi.hoisted(() => ({
  permissions: new Set(['mall:promotion:list', 'mall:promotion:create']),
}));

vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

function render(node: ReactNode) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: '/edit', element: node }], {
    initialEntries: ['/edit'],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

it('满减与限时折扣新增入口各展示三个业务步骤', () => {
  const reward = render(<RewardActivityEditPage />);
  expect(reward).toContain('基本信息');
  expect(reward).toContain('适用范围');
  expect(reward).toContain('阶梯优惠规则');

  const discount = render(<DiscountActivityEditPage />);
  expect(discount).toContain('基本信息');
  expect(discount).toContain('选择商品及已有SKU');
  expect(discount).toContain('SKU批量折扣规则');
});

it('满减第二步拒绝空指定范围、非法编号且保留真实大编号', () => {
  const values = activityEditorValues();
  expect(() => validateRewardScope(values)).not.toThrow();
  expect(() => validateRewardScope({ ...values, productScope: 'SPU_IDS' })).toThrow(
    '请选择适用商品或分类',
  );
  expect(() =>
    validateRewardScope({
      ...values,
      productScope: 'CATEGORY_IDS',
      productScopeValues: ['9007199254740993'],
    }),
  ).not.toThrow();
  expect(() =>
    validateRewardScope({
      ...values,
      productScope: 'CATEGORY_IDS',
      productScopeValues: ['9223372036854775808'],
    }),
  ).toThrow('编号不合法');
  expect(() =>
    validateRewardScope({
      ...values,
      productScope: 'ALL',
      productScopeValues: ['旧范围不会提交'],
    }),
  ).not.toThrow();
});

it('限时折扣新增不创建虚假SKU，已有跨商品规则按原API精度回填及提交', () => {
  expect(activityEditorValues().products).toEqual([]);
  const activity = {
    id: '9007199254740993',
    name: '跨商品折扣',
    status: 0 as const,
    startTime: '2026-12-20 00:00:00',
    endTime: '2026-12-31 00:00:00',
    remark: null,
    products: [
      {
        spuId: '9007199254740994',
        skuId: '9007199254740995',
        discountType: 'PERCENT' as const,
        discountPercent: 8765,
        discountPrice: null,
      },
      {
        spuId: '9007199254740996',
        skuId: '9007199254740997',
        discountType: 'PRICE' as const,
        discountPercent: null,
        discountPrice: '12.34',
      },
    ],
  };
  const values = activityEditorValues(activity);
  expect(values.products?.[0].discountRate).toBe('8.765');
  expect(discountPayload(values).products).toEqual(activity.products);
});
