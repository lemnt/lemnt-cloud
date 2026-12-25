import { expect, it, vi } from 'vitest';
import {
  availableCategoryOptions,
  runProductOperations,
  targetStock,
  type OperationResult,
  type StockOperation,
} from './batchProductOperations';
import type { Category } from './types';

it('可用库存增减校验拒绝缺少数量、零、非整件、负库存和超出 INT 上限', () => {
  expect(targetStock(8, -8)).toBe(0);
  expect(targetStock(5, 4)).toBe(9);
  for (const delta of [null, 0, 0.5, -9, 2147483647]) {
    expect(targetStock(8, delta)).toBeUndefined();
  }
});

it('分类选项只包含启用分类，停用或缺失父节点的子分类不能选择', () => {
  const category = (id: string, parentId: string | null, status: Category['status']): Category => ({
    id,
    parentId,
    name: id,
    status,
    picUrl: null,
    sort: 0,
  });
  expect(
    availableCategoryOptions([
      category('1', null, 'ENABLED'),
      category('2', '1', 'ENABLED'),
      category('3', null, 'DISABLED'),
      category('4', '3', 'ENABLED'),
      category('5', '999', 'ENABLED'),
      category('6', '2', 'ENABLED'),
    ]),
  ).toEqual([
    { value: '1', label: '1' },
    { value: '2', label: '1 / 2' },
  ]);
});

it('单条写入失败不视为已拒绝、继续其他商品；重放时保留原幂等请求', async () => {
  const operations: StockOperation[] = ['9007199254740993123', '9007199254740993124', '4'].map(
    (id) => ({
      id,
      spuId: '1',
      requestNo: 'batch-1',
      label: id,
      delta: 2,
      expectedStock: 8,
      reason: '补货',
    }),
  );
  const execute = vi
    .fn()
    .mockResolvedValueOnce({ status: 'applied', message: '成功', resultingStock: 10 })
    .mockRejectedValueOnce(new Error('响应超时'))
    .mockResolvedValueOnce({ status: 'rejected', message: '库存已变化' });
  const results: OperationResult[] = [];
  await runProductOperations(
    operations,
    execute,
    () => true,
    (result) => results.push(result),
  );
  expect(results.map((result) => result.status)).toEqual(['applied', 'unknown', 'rejected']);
  expect(execute.mock.calls.map(([op]) => op.id)).toEqual(
    operations.map((operation) => operation.id),
  );
  const replay = vi
    .fn()
    .mockResolvedValue({ status: 'applied', message: '成功', resultingStock: 10 });
  await runProductOperations(
    operations.filter(
      (operation) => results.find((result) => result.id === operation.id)?.status === 'unknown',
    ),
    replay,
    () => true,
    () => {},
  );
  expect(replay).toHaveBeenCalledExactlyOnceWith(operations[1]);
});

it('登录状态失效后不再继续发送其他商品写请求', async () => {
  const operations = ['1', '2'].map((id) => ({ id, spuId: id, label: id }));
  let active = true;
  const execute = vi.fn(async () => {
    active = false;
    return { status: 'applied' as const, message: '成功' };
  });
  const results: OperationResult[] = [];
  await runProductOperations(
    operations,
    execute,
    () => active,
    (result) => results.push(result),
  );
  expect(execute).toHaveBeenCalledTimes(1);
  expect(results.map((result) => result.status)).toEqual(['applied', 'skipped']);
});
