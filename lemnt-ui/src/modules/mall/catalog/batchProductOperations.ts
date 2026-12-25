import { MAX_STOCK } from './constants';
import type { Category, Spu } from './types';

export const MAX_BULK_SPUS_FOR_STOCK = 20;
export const MAX_BULK_SKUS = 100;

export interface StockPreviewRow {
  id: string;
  spuId: string;
  spuName: string;
  skuName: string;
  skuCode: string;
  stock: number;
}

export function stockPreview(spus: Spu[], selectedSpuIds: string[]): StockPreviewRow[] {
  return spus
    .filter((spu) => selectedSpuIds.includes(spu.id) && spu.status !== 'RECYCLED')
    .flatMap((spu) =>
      spu.skus
        .filter((sku) => sku.spuId === spu.id && Number.isInteger(sku.stock) && sku.stock >= 0)
        .map((sku) => ({
          id: sku.id,
          spuId: spu.id,
          spuName: spu.name,
          skuName: sku.name,
          skuCode: sku.code,
          stock: sku.stock,
        })),
    );
}

export function targetStock(stock: number, delta: number | null): number | undefined {
  if (
    !Number.isInteger(stock) ||
    stock < 0 ||
    delta == null ||
    !Number.isInteger(delta) ||
    delta === 0
  )
    return undefined;
  const target = stock + delta;
  return target >= 0 && target <= MAX_STOCK ? target : undefined;
}

export function availableCategoryOptions(categories: Category[]) {
  return categories
    .filter(
      (category) =>
        category.status === 'ENABLED' &&
        (category.parentId == null ||
          categories.some(
            (parent) =>
              parent.id === category.parentId &&
              parent.status === 'ENABLED' &&
              parent.parentId == null,
          )),
    )
    .map((category) => ({
      value: category.id,
      label: category.parentId
        ? (categories.find((parent) => parent.id === category.parentId)?.name ??
            category.parentId) +
          ' / ' +
          category.name
        : category.name,
    }));
}

export type OperationStatus = 'pending' | 'applied' | 'rejected' | 'unknown' | 'skipped';
export interface OperationResult {
  id: string;
  status: OperationStatus;
  message: string;
  resultingStock?: number;
  categoryId?: string;
}
export interface ProductOperation {
  id: string;
  spuId: string;
  label: string;
}
export interface StockOperation extends ProductOperation {
  requestNo: string;
  expectedStock: number;
  delta: number;
  reason: string;
}
export interface CategoryOperation extends ProductOperation {
  expectedCategoryId: string;
  targetCategoryId: string;
}

/** A thrown write may have committed: never treat it as a confirmed rejection. */
export async function runProductOperations<T extends ProductOperation>(
  operations: T[],
  execute: (operation: T) => Promise<Omit<OperationResult, 'id'>>,
  canContinue: () => boolean,
  onResult: (result: OperationResult) => void,
) {
  for (const operation of operations) {
    if (!canContinue()) {
      onResult({ id: operation.id, status: 'skipped', message: '登录会话或权限已变化，未提交' });
      continue;
    }
    try {
      onResult({ id: operation.id, ...(await execute(operation)) });
    } catch (error) {
      onResult({
        id: operation.id,
        status: 'unknown',
        message: error instanceof Error ? error.message : '响应未确认',
      });
    }
  }
}
