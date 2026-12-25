import { beforeEach, expect, it, vi } from 'vitest';
import { adjustProductStock, getSpusForStock, moveProductCategory } from './productBulkApi';
import type { StockOperation } from '../batchProductOperations';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/api/request', () => ({ request }));
beforeEach(() => request.mockReset());

const op: StockOperation = {
  id: '9223372036854775806',
  spuId: '9007199254740993123',
  label: 'SKU',
  expectedStock: 8,
  delta: -2,
  reason: '盘点',
  requestNo: 'p1-1',
};

it('库存接口发送精确SKU/SPU及原请求号，响应必须匹配原编号和目标库存', async () => {
  const response = {
    requestNo: op.requestNo,
    skuId: op.id,
    spuId: op.spuId,
    applied: true,
    resultingStock: 6,
    message: '成功',
  };
  request.mockResolvedValue({ data: response });
  await expect(adjustProductStock(op)).resolves.toMatchObject({
    status: 'applied',
    resultingStock: 6,
  });
  expect(request).toHaveBeenCalledWith({
    method: 'PUT',
    url: '/spus/9007199254740993123/stock-adjustments/9223372036854775806',
    data: { requestNo: 'p1-1', expectedStock: 8, delta: -2, reason: '盘点' },
  });
  request.mockResolvedValue({ data: { ...response, resultingStock: 8 } });
  await expect(adjustProductStock(op)).rejects.toThrow();
});

it('业务拒绝单独标记，非匹配返回不得当作成功', async () => {
  request.mockResolvedValue({
    data: {
      spuId: op.spuId,
      skuId: op.id,
      requestNo: op.requestNo,
      applied: false,
      resultingStock: 3,
      message: '已变化',
    },
  });
  await expect(adjustProductStock(op)).resolves.toEqual({
    status: 'rejected',
    resultingStock: 3,
    message: '已变化',
  });
  request.mockResolvedValue({
    data: { spuId: op.spuId, applied: true, categoryId: '3', message: 'ok' },
  });
  await expect(
    moveProductCategory({
      id: op.spuId,
      spuId: op.spuId,
      label: '商品',
      expectedCategoryId: '1',
      targetCategoryId: '2',
    }),
  ).rejects.toThrow();
});

it('批量详情使用重复式ID参数并拒绝未选择的商品', async () => {
  request.mockResolvedValue({ data: [] });
  await expect(getSpusForStock([op.spuId, '2'])).resolves.toEqual([]);
  expect(request.mock.lastCall?.[0].params.toString()).toBe('ids=9007199254740993123&ids=2');
  request.mockResolvedValue({
    data: [
      {
        id: '77',
        name: 'x',
        code: 'x',
        categoryId: '1',
        brandId: '1',
        status: 'ON_SHELF',
        skus: [],
      },
    ],
  });
  await expect(getSpusForStock([op.spuId])).rejects.toThrow();
});
