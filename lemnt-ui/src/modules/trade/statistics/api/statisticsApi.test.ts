import { expect, it, vi } from 'vitest';
import { request } from '@/api/request';
import { getProductSalesRank } from './statisticsApi';

vi.mock('@/api/request', () => ({ request: vi.fn() }));

it.each(['QUANTITY', 'AMOUNT'] as const)('按 %s 读取商品排行顶层分页并保留长编号', async (sort) => {
  const range = { from: '2026-12-20', to: '2026-12-26' };
  const row = {
    spuId: '9223372036854775807',
    spuName: '商品',
    saleQuantity: 3,
    saleAmount: '23.40',
    orderCount: 1,
  };
  vi.mocked(request<unknown[]>).mockResolvedValueOnce({
    code: 200,
    data: [],
    rows: [row],
    total: 21,
  });
  expect(await getProductSalesRank(range, sort, 2, 20)).toEqual({ rows: [row], total: 21 });
  expect(request).toHaveBeenCalledWith({
    url: '/trade/admin/statistics/products/rank-page',
    params: { ...range, sort, pageNum: 2, pageSize: 20 },
  });
});
