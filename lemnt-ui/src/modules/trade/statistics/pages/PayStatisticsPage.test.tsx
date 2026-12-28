import { recentDateRange } from '@/shared/components/AdminStatisticsPage';
import { renderToStaticMarkup } from 'react-dom/server';
import { App, type DrawerProps } from 'antd';
import { beforeEach, expect, it, vi } from 'vitest';
import PayStatisticsPage from './PayStatisticsPage';
import PaymentTrendDrawer from '../../payment/pages/PaymentTrendDrawer';
import type { PaySummary } from '../api/statisticsApi';
import type { PaymentTrendDay } from '../../payment/api/paymentApi';

const { permissions, query } = vi.hoisted(() => ({
  permissions: new Set<string>(),
  query: vi.fn(),
}));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQuery: query,
}));
// Drawer portal does not render in static markup, so expose only its content for layout assertions.
vi.mock('antd', async (importOriginal) => ({
  ...(await importOriginal<typeof import('antd')>()),
  Drawer: ({ title, children, size }: DrawerProps) => (
    <section data-drawer-width={size}>
      {title}
      {children}
    </section>
  ),
}));

const summary: PaySummary = {
  payCount: 42,
  payAmount: '9007199254740993.01',
  refundCount: 0,
  refundAmount: '0.00',
  walletBalance: '1200.10',
  walletRecharge: '9876543210123456.78',
  walletExpense: '400.00',
};
const trend: PaymentTrendDay[] = [
  { date: '2026-12-24', payments: 1, paid: '9007199254740993.01', recharged: '10.20' },
];

beforeEach(() => {
  permissions.clear();
  query.mockReset().mockReturnValue({
    data: undefined,
    isFetching: false,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
});

function renderOverview() {
  return renderToStaticMarkup(
    <App>
      <PayStatisticsPage />
    </App>,
  );
}

function renderTrend() {
  return renderToStaticMarkup(
    <App>
      <PaymentTrendDrawer onClose={() => {}} />
    </App>,
  );
}

it('支付概览权限独立，默认近七天显示四项指标与全量钱包快照但不填假零', () => {
  permissions.add('trade:statistics:query');
  expect(renderOverview()).toContain('没有支付概览查询权限');
  permissions.add('trade:payment-statistics:query');
  const html = renderOverview();
  expect(html.match(/class="[^"]*admin-statistic-card/g)).toHaveLength(4);
  expect(html).toContain('钱包全量快照（不随区间变化）');
  expect(html).toContain('开始日期');
  expect(html).toContain('—');
  expect(html).not.toContain('>0.00<');
  expect(query).toHaveBeenLastCalledWith(
    expect.objectContaining({
      queryKey: ['pay', 'statistics', recentDateRange(7)],
      enabled: true,
    }),
  );
});

it('支付金额与钱包快照精确保留大金额和两位小数，真实零值仍可见', () => {
  permissions.add('trade:payment-statistics:query');
  query.mockReturnValue({ data: summary, isFetching: false, isLoading: false, isError: false });
  const html = renderOverview();
  expect(html).toContain('9,007,199,254,740,993.01');
  expect(html).toContain('9,876,543,210,123,456.78');
  expect(html).toContain('1,200.10');
  expect(html).toContain('>0.00<');
  expect(html).toContain('按退款记录创建时间归期');
  query.mockReturnValue({
    data: summary,
    isFetching: false,
    isLoading: false,
    isError: true,
    error: new Error('测试异常'),
    refetch: vi.fn(),
  });
  expect(renderOverview()).toContain('支付概览读取失败');
  expect(renderOverview()).not.toContain('9,007,199,254,740,993.01');
});

it('到账趋势仍要求支付和充值列表权限，未选择区间不自动查询', () => {
  permissions.add('trade:payment:list');
  expect(renderTrend()).toContain('没有到账趋势查询权限');
  permissions.add('trade:wallet-recharge:list');
  const html = renderTrend();
  expect(html).toContain('请选择日期区间并查询');
  expect(html).toContain('按到账日统计（订单支付与充值毛额）');
  expect(html).toContain('min(800px, 100vw)');
  expect(query).toHaveBeenLastCalledWith(
    expect.objectContaining({
      queryKey: ['trade-payment', 'trend', undefined],
      enabled: false,
    }),
  );
});

it('到账趋势保留两列不同毛额与真实日期，错误仍可重试', () => {
  permissions.add('trade:payment:list');
  permissions.add('trade:wallet-recharge:list');
  query.mockReturnValue({ data: trend, isFetching: false, isLoading: false, isError: false });
  const html = renderTrend();
  expect(html).toContain('订单支付毛额（元）');
  expect(html).toContain('充值实付毛额（元）');
  expect(html).toContain('2026-12-24');
  expect(html).toContain('9,007,199,254,740,993.01');
  expect(html).toContain('10.20');
  query.mockReturnValue({
    data: trend,
    isFetching: false,
    isLoading: false,
    isError: true,
    error: new Error('测试异常'),
    refetch: vi.fn(),
  });
  expect(renderTrend()).toContain('到账趋势读取失败');
  expect(renderTrend()).toMatch(/重\s*试/);
  expect(renderTrend()).not.toContain('9,007,199,254,740,993.01');
});
