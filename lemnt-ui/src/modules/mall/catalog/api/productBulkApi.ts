import { request } from '@/api/request';
import { decodeId, decodeList, decodeSpu } from '../catalogDecoders';
import { MAX_STOCK } from '../constants';
import { MAX_BULK_SPUS_FOR_STOCK } from '../batchProductOperations';
import type { CategoryOperation, OperationResult, StockOperation } from '../batchProductOperations';

function productId(value: unknown) {
  const id = decodeId(value);
  if (id.length > 19 || BigInt(id) > 9223372036854775807n) throw new Error('商品编号超出范围');
  return id;
}

function resultRecord(
  value: unknown,
): Record<string, unknown> & { applied: boolean; message: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('批量操作结果格式不合法');
  const row = value as Record<string, unknown>;
  if (typeof row.applied !== 'boolean' || typeof row.message !== 'string')
    throw new Error('批量操作结果字段不合法');
  return { ...row, applied: row.applied, message: row.message };
}

export async function getSpusForStock(ids: string[]) {
  if (!ids.length || ids.length > MAX_BULK_SPUS_FOR_STOCK || new Set(ids).size !== ids.length)
    throw new Error('库存预览商品数量不合法');
  const params = new URLSearchParams();
  ids.forEach((id) => params.append('ids', productId(id)));
  const rows = decodeList((await request<unknown>({ url: '/spus/batch', params })).data, decodeSpu);
  const skuIds = rows.flatMap((row) => row.skus.map((sku) => sku.id));
  if (
    rows.some((row) => !ids.includes(row.id) || row.skus.some((sku) => sku.spuId !== row.id)) ||
    new Set(rows.map((row) => row.id)).size !== rows.length ||
    new Set(skuIds).size !== skuIds.length
  )
    throw new Error('库存预览返回了未选择或重复的商品/SKU');
  return rows;
}

export async function adjustProductStock(
  operation: StockOperation,
): Promise<Omit<OperationResult, 'id'>> {
  const { requestNo, expectedStock, delta, reason, id, spuId } = operation;
  const row = resultRecord(
    (
      await request<unknown>({
        method: 'PUT',
        url: `/spus/${productId(spuId)}/stock-adjustments/${productId(id)}`,
        data: { requestNo, expectedStock, delta, reason },
      })
    ).data,
  );
  if (row.requestNo !== requestNo || productId(row.spuId) !== spuId || productId(row.skuId) !== id)
    throw new Error('库存调整响应与原请求不匹配');
  const stock = row.resultingStock;
  if (
    stock != null &&
    (typeof stock !== 'number' || !Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK)
  )
    throw new Error('库存调整结果不合法');
  if (row.applied && stock !== expectedStock + delta)
    throw new Error('库存调整成功响应缺少正确的调整后库存');
  return {
    status: row.applied ? 'applied' : 'rejected',
    message: row.message,
    resultingStock: typeof stock === 'number' ? stock : undefined,
  };
}

export async function moveProductCategory(
  operation: CategoryOperation,
): Promise<Omit<OperationResult, 'id'>> {
  const { spuId, expectedCategoryId, targetCategoryId } = operation;
  const row = resultRecord(
    (
      await request<unknown>({
        method: 'PUT',
        url: `/spus/${productId(spuId)}/category`,
        data: {
          expectedCategoryId: productId(expectedCategoryId),
          targetCategoryId: productId(targetCategoryId),
        },
      })
    ).data,
  );
  if (productId(row.spuId) !== spuId) throw new Error('分类更新响应与原请求不匹配');
  const categoryId = row.categoryId == null ? undefined : productId(row.categoryId);
  if (row.applied && categoryId !== targetCategoryId)
    throw new Error('分类更新成功与目标分类不匹配');
  return { status: row.applied ? 'applied' : 'rejected', message: row.message, categoryId };
}
