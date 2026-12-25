import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { PickUpVerifyPage } from './PickUpVerifyPage';
import { pages } from '@/router/routes';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
it('没有核销查询权限时拒绝', () => {
  permissions.clear();
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <App>
        <PickUpVerifyPage />
      </App>
    </QueryClientProvider>,
  );
  expect(html).toContain('没有自提核销查询权限');
});
it('店员核销台已注册路由', () => {
  expect(pages['trade/pick-up-verify/index']).toBeDefined();
});

it('确认核销要求当前八位码与有效待核销订单匹配', async () => {
  const { canVerifyPreview } = await import('./PickUpVerifyPage');
  const preview = {
    orderNo: 'TR1',
    status: 'PAID',
    storeId: '7',
    storeName: '门店',
    storePhone: null,
    storeAddress: null,
    verifyCode: '12345678',
  };
  expect(canVerifyPreview('12345678', preview)).toBe(true);
  expect(canVerifyPreview('12345679', preview)).toBe(false);
  expect(canVerifyPreview('12345678', undefined)).toBe(false);
  expect(canVerifyPreview('12345678', { ...preview, status: 'COMPLETED' })).toBe(false);
  expect(canVerifyPreview('12345678', { ...preview, storeId: null })).toBe(false);
});
