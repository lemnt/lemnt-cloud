import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { HomeOperations, localTodayRange } from './HomeOperations';
import { catalogKeys } from '@/modules/mall/catalog/hooks/catalogKeys';
import { fulfillmentKeys } from '@/modules/trade/fulfillment/constants';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

it('今日按浏览器本地年月日生成，且只有权限允许的真实指标出现', () => {
  expect(localTodayRange(new Date(2026, 11, 24, 23))).toEqual({
    from: '2026-12-24',
    to: '2026-12-24',
  });
  permissions.clear();
  const cache = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  cache.setQueryData(catalogKeys.counts({}), { soldOut: 4, lowStock: 5 });
  cache.setQueryData(fulfillmentKeys.orderWorkload, {
    shipments: 1,
    pickups: 2,
    afterSales: 3,
    withdrawals: 4,
  });
  cache.setQueryData(['trade', 'statistics', 'summary', localTodayRange()], {
    orderCount: 6,
    paidPrice: '9007199254740993.01',
  });
  const render = () =>
    renderToStaticMarkup(
      <MemoryRouter>
        <QueryClientProvider client={cache}>
          <HomeOperations />
        </QueryClientProvider>
      </MemoryRouter>,
    );
  expect(render()).not.toContain('今日交易经营');
  expect(render()).not.toContain('商品库存预警');
  cache.setQueryData(['member', 'growth', localTodayRange()], { newCount: 17 });
  expect(render()).not.toContain('今日新增会员');
  permissions.add('member:user:query');
  expect(render()).toContain('今日新增会员');
  expect(render()).toContain('17');
  permissions.add('trade:statistics:query');
  expect(render()).toContain('9,007,199,254,740,993.01');
  permissions.add('product:spu:list');
  expect(render()).toContain('商品库存预警');
  permissions.add('trade:fulfillment:list');
  permissions.add('trade:after-sale:list');
  expect(render()).not.toContain('实时交易待办');
  permissions.add('trade:brokerage:list');
  expect(render()).toContain('实时交易待办');
});
