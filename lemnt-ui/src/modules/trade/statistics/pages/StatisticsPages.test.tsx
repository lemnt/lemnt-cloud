import { recentDateRange } from '@/shared/components/AdminStatisticsPage';
import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { beforeEach, expect, it, vi } from 'vitest';
import ProductSalesPage from './ProductSalesPage';
import TradeStatisticsPage from './TradeStatisticsPage';
import type { ReactNode } from 'react';
import type {
  ProductSalesDay,
  ProductSalesRank,
  ProductSalesSummary,
  TradeComparison,
  TradeDay,
  TradeSummary,
} from '../api/statisticsApi';

const { query, permission } = vi.hoisted(() => ({
  permission: { allowed: true },
  query: vi.fn(),
}));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQuery: query,
}));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({
    can: (code: string) => permission.allowed && code === 'trade:statistics:query',
  }),
}));

function queryResult(data?: unknown) {
  return {
    data,
    isFetching: false,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
}

beforeEach(() => {
  permission.allowed = true;
  query.mockReset().mockReturnValue(queryResult());
});

function render(node: ReactNode) {
  return renderToStaticMarkup(<App>{node}</App>);
}

it('交易统计默认近七天展示标题、四项指标和区间区块，但不假造统计数据', () => {
  const html = render(<TradeStatisticsPage />);
  for (const label of [
    '交易统计',
    '订单数',
    '已支付订单数',
    '下单会员数',
    '支付金额（元）',
    '区间明细',
    '环比上一等长区间',
    '按日明细',
  ]) {
    expect(html).toContain(label);
  }
  expect(html).toContain('—');
  expect(html).not.toContain('>0.00<');
  expect(html).toContain(recentDateRange(7).from);
  expect(html).toContain(recentDateRange(7).to);
  expect(query).toHaveBeenCalledTimes(3);
  for (const [options] of query.mock.calls) expect(options).toMatchObject({ enabled: true });
});

it('商品销售默认近七天展示四项指标、按日销售及两种排行方式', () => {
  const html = render(<ProductSalesPage />);
  for (const label of [
    '商品销售统计',
    '在售出单SPU数',
    '售出SKU数',
    '已售件数',
    '销售额（元）',
    '按日销售',
    '销售排行',
    '按销量',
    '按销售额',
  ]) {
    expect(html).toContain(label);
  }
  expect(html).toContain('—');
  expect(html).not.toContain('>0.00<');
  expect(html).toContain(recentDateRange(7).from);
  expect(html).toContain(recentDateRange(7).to);
  expect(query).toHaveBeenCalledWith(
    expect.objectContaining({
      queryKey: [
        'product',
        'sales',
        'rank',
        recentDateRange(7),
        'QUANTITY',
        { pageNum: 1, pageSize: 20 },
      ],
      enabled: true,
    }),
  );
  for (const [options] of query.mock.calls) expect(options).toMatchObject({ enabled: true });
});

it('无交易统计查询权限时直接访问两种统计页均拒绝', () => {
  permission.allowed = false;
  expect(render(<TradeStatisticsPage />)).toContain('没有交易统计查询权限');
  expect(render(<ProductSalesPage />)).toContain('没有商品销售统计查询权限');
  for (const [options] of query.mock.calls) expect(options).toMatchObject({ enabled: false });
});

it('交易统计保持金额精度、真实零值及无上期数据语义', () => {
  const totals: TradeSummary = {
    orderCount: 42,
    paidOrderCount: 41,
    buyerCount: 20,
    orderPrice: '9007199254740993.01',
    paidPrice: '9007199254740993.01',
    discountPrice: '0.00',
    deliveryPrice: '0.00',
    adjustmentPrice: '0.00',
    usePoint: 0,
    givePoint: 0,
    refundCount: 0,
    refundPrice: '0.00',
  };
  const comparison: TradeComparison = {
    current: totals,
    previous: totals,
    orderCountGrowth: null,
    paidPriceGrowth: 0,
  };
  const days: TradeDay[] = [
    {
      day: '2026-12-24',
      orderCount: 42,
      paidOrderCount: 41,
      orderPrice: totals.orderPrice,
      paidPrice: totals.paidPrice,
      refundPrice: totals.refundPrice,
    },
  ];
  query
    .mockReturnValueOnce(queryResult(totals))
    .mockReturnValueOnce(queryResult(comparison))
    .mockReturnValueOnce(queryResult(days));
  const html = render(<TradeStatisticsPage />);
  expect(html).toContain('9,007,199,254,740,993.01');
  expect(html).toContain('0.00');
  expect(html).toContain('上期无数据');
  expect(html).toContain('0%');
  expect(html).toContain('2026-12-24');
});

it('商品销售统计金额保留精度，排行与按日列都展示真实金额', () => {
  const amount = '9007199254740993.01';
  const totals: ProductSalesSummary = {
    spuCount: 1,
    skuCount: 1,
    saleQuantity: 1,
    saleAmount: amount,
    refundQuantity: 0,
    refundAmount: '0.00',
    orderCount: 1,
  };
  const days: ProductSalesDay[] = [
    {
      day: '2026-12-24',
      orderCount: 1,
      saleQuantity: 1,
      saleAmount: amount,
      refundQuantity: 0,
    },
  ];
  const rows: ProductSalesRank[] = [
    { spuId: '1', spuName: '测试商品', orderCount: 1, saleQuantity: 1, saleAmount: amount },
  ];
  query
    .mockReturnValueOnce(queryResult(totals))
    .mockReturnValueOnce(queryResult(days))
    .mockReturnValueOnce(queryResult({ rows, total: 1 }));
  const html = render(<ProductSalesPage />);
  expect(html.match(/9,007,199,254,740,993\.01/g)?.length).toBeGreaterThanOrEqual(3);
  expect(html).toContain('测试商品');
  expect(html).toContain('2026-12-24');
});
