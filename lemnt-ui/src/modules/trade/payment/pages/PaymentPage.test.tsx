import { MemoryRouter } from 'react-router-dom';
import { useSession } from '@/stores/userStore';
import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { PaymentPage, PaymentRefundPage, PaymentChannelPage } from './PaymentPage';
import { pages } from '@/router/routes';
import type { ReactNode } from 'react';
const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
// 服务端静态渲染默认读 Zustand 启动快照；这里显式渲染给定登录态。
vi.mock('@/stores/userStore', async (original) => {
  const actual = await original<typeof import('@/stores/userStore')>();
  return {
    ...actual,
    useSession: Object.assign(
      <T,>(select: (state: ReturnType<typeof actual.useSession.getState>) => T) =>
        select(actual.useSession.getState()),
      actual.useSession,
    ),
  };
});
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
function render(node: ReactNode) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <App>{node}</App>
    </QueryClientProvider>,
  );
}
it('支付单、支付退单及渠道各自检查权限，均不提供手工造单入口', () => {
  permissions.clear();
  for (const Page of [PaymentPage, PaymentRefundPage, PaymentChannelPage])
    expect(render(<Page />)).toContain('没有');
  permissions.add('trade:payment:list');
  expect(render(<PaymentRefundPage />)).toContain('没有支付退单列表权限');
  expect(render(<PaymentPage />)).not.toContain('发起支付');
  permissions.clear();
  permissions.add('trade:payment-channel:list');
  const html = render(<PaymentChannelPage />);
  expect(html).toContain('支持的支付渠道');
  expect(html).not.toContain('新增');
  expect(html).not.toContain('密钥');
});
it('三个后台菜单component均已注册', () => {
  for (const key of [
    'trade/payment/index',
    'trade/payment-refund/index',
    'trade/payment-channel/index',
  ])
    expect(pages[key]).toBeDefined();
});
it('到账趋势入口同时要求支付和充值列表权限', () => {
  permissions.clear();
  permissions.add('trade:payment:list');
  expect(render(<PaymentPage />)).not.toContain('到账趋势');
  permissions.add('trade:wallet-recharge:list');
  expect(render(<PaymentPage />)).toContain('到账趋势');
  permissions.add('trade:payment-refund:list');
  expect(render(<PaymentRefundPage />)).not.toContain('到账趋势');
});

it('只连接到有授权的真实对侧菜单，支持自定义菜单路径', () => {
  const old = useSession.getState().menus;
  const element = (
    <MemoryRouter>
      <PaymentPage />
    </MemoryRouter>
  );
  try {
    useSession.setState({
      menus: [{ path: '/finance/returns', component: 'trade/payment-refund/index' }],
    });
    permissions.clear();
    permissions.add('trade:payment:list');
    expect(render(element)).not.toContain('href="/finance/returns"');
    permissions.add('trade:payment-refund:list');
    expect(render(element)).toContain('href="/finance/returns"');
    useSession.setState({
      menus: [{ path: '//external.invalid', component: 'trade/payment-refund/index' }],
    });
    expect(render(element)).not.toContain('查看支付退单');
    useSession.setState({ menus: [] });
    expect(render(element)).not.toContain('查看支付退单');
  } finally {
    useSession.setState({ menus: old });
    permissions.clear();
  }
});
