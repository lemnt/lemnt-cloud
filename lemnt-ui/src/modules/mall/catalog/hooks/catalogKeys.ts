import type { SpuQuery, SpuFilter, BrandQuery } from '../types';
export const catalogKeys = {
  all: ['mall-catalog'] as const,
  categoryTree: () => [...catalogKeys.all, 'category-tree'] as const,
  brandPage: (params: BrandQuery) => [...catalogKeys.all, 'brand-page', params] as const,
  categories: () => [...catalogKeys.all, 'categories'] as const,
  category: (id: string) => [...catalogKeys.all, 'category', id] as const,
  brands: () => [...catalogKeys.all, 'brands'] as const,
  brand: (id: string) => [...catalogKeys.all, 'brand', id] as const,
  counts: (filters: SpuFilter) => [...catalogKeys.all, 'counts', filters] as const,
  spus: (params: SpuQuery) => [...catalogKeys.all, 'spus', params] as const,
  bulkStockPreview: (ids: string[]) => [...catalogKeys.all, 'bulk-stock-preview', ids] as const,
  spu: (id: string) => [...catalogKeys.all, 'spu', id] as const,
};
