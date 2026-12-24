import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { MemberRelatedData } from './MemberRelatedData';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
function render() {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <App>
        <MemberRelatedData memberId="9007199254740993" />
      </App>
    </QueryClientProvider>,
  );
}
it('会员明细按业务独立权限显示，禁止越权券、余额、分销信息', () => {
  permissions.clear();
  expect(render()).not.toContain('ant-tabs');
  permissions.add('member:point:query');
  const html = render();
  expect(html).toContain('积分流水');
  expect(html).not.toContain('持有优惠券');
  expect(html).not.toContain('余额变动');
  expect(html).not.toContain('分销关系');
  permissions.add('mall:coupon:list');
  permissions.add('member:signin:query');
  permissions.add('trade:wallet:list');
  expect(render()).toContain('持有优惠券');
  expect(render()).toContain('签到记录');
  expect(render()).not.toContain('余额变动');
  permissions.add('trade:wallet:query');
  permissions.add('trade:brokerage:list');
  expect(render()).toContain('余额变动');
  expect(render()).toContain('分销关系');
});
