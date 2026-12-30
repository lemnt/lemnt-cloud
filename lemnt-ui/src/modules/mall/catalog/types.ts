import type { ProductParameter } from './productParameters';

export type TaxonomyStatus = 'ENABLED' | 'DISABLED';
export type ShelfStatus = 'ON_SHELF' | 'OFF_SHELF';
export type SpuStatus = ShelfStatus | 'RECYCLED';
export type SpuStockStatus = 'SOLD_OUT' | 'LOW_STOCK';
export interface Category {
  id: string;
  parentId: string | null;
  name: string;
  picUrl: string | null;
  sort: number;
  status: TaxonomyStatus;
}
export interface CategoryTree extends Category {
  children?: CategoryTree[];
}
export interface BrandQuery {
  name?: string;
  status?: TaxonomyStatus;
  pageNum: number;
  pageSize: number;
}
export interface Brand {
  id: string;
  name: string;
  picUrl: string | null;
  description: string | null;
  sort: number;
  status: TaxonomyStatus;
}
export interface CategorySaveRequest {
  parentId: string | null;
  name: string;
  picUrl?: string;
  sort: number;
  status: TaxonomyStatus;
}
export interface BrandSaveRequest {
  name: string;
  picUrl?: string;
  description?: string;
  sort: number;
  status: TaxonomyStatus;
}
export interface SkuSpec {
  specId: string | null;
  specName: string;
  specValueId: string | null;
  specValueName: string;
}
export interface Sku {
  visible?: boolean;
  defaultSelected?: boolean;
  weight: string | null;
  volume: string | null;
  id: string;
  spuId: string | null;
  code: string;
  name: string;
  price: string;
  marketPrice?: string | null;
  costPrice?: string | null;
  barCode?: string | null;
  firstBrokeragePrice?: string;
  secondBrokeragePrice?: string;
  stock: number;
  image: string | null;
  specs: SkuSpec[];
  status: ShelfStatus;
}
export interface Spu {
  parameters?: ProductParameter[];
  editVersion?: string;
  deliveryTypes: number[];
  deliveryTemplateId: string | null;
  id: string;
  code: string;
  name: string;
  keyword: string | null;
  introduction: string | null;
  sliderPicUrls: string[];
  sort: number | null;
  virtualSalesCount?: number | null;
  giveIntegral?: number | null;
  subCommissionType?: boolean;
  price?: string;
  marketPrice?: string;
  costPrice?: string;
  stock?: number;
  salesCount?: number;
  createTime?: string;
  specType?: boolean | null;
  categoryId: string;
  brandId: string;
  description: string | null;
  image: string | null;
  status: SpuStatus;
  skus: Sku[];
}
/** 商品列表与状态统计共用的真实商品筛选字段。 */
export interface SpuFilter {
  name?: string;
  keyword?: string;
  categoryId?: string;
  brandId?: string;
}
/** 商品分页包含单独的状态与分页参数。 */
export interface SpuQuery extends SpuFilter {
  stockStatus?: SpuStockStatus;
  status?: SpuStatus;
  pageNum?: number;
  pageSize?: number;
}
/** 服务端同筛选条件下的商品状态数量，不由当前页行数推算。 */
export interface SpuStatusCounts {
  onShelf: number;
  offShelf: number;
  recycled: number;
  soldOut: number;
  lowStock: number;
}
export interface SkuCreateRequest {
  visible?: boolean;
  defaultSelected?: boolean;
  weight?: string;
  volume?: string;
  code?: string;
  price: number;
  marketPrice?: string;
  costPrice?: string;
  barCode?: string;
  firstBrokeragePrice?: string;
  secondBrokeragePrice?: string;
  stock: number;
  image?: string;
  specs: { specId: string; specValueId: string }[];
}
export interface SpuCreateRequest {
  parameters?: ProductParameter[];
  deliveryTypes: number[];
  deliveryTemplateId?: string;
  code?: string;
  name: string;
  keyword: string;
  introduction?: string;
  sliderPicUrls: string[];
  sort: number;
  virtualSalesCount?: number;
  giveIntegral?: number;
  subCommissionType?: boolean;
  specType?: boolean;
  categoryId: string;
  brandId?: string;
  description?: string;
  image?: string;
  skus: SkuCreateRequest[];
}
export interface SpuUpdateRequest {
  parameters?: ProductParameter[];
  deliveryTypes: number[];
  deliveryTemplateId?: string;
  skus: (SkuCreateRequest & { id?: string })[];
  name: string;
  keyword: string;
  introduction?: string;
  sliderPicUrls: string[];
  sort: number;
  virtualSalesCount?: number;
  giveIntegral?: number;
  subCommissionType?: boolean;
  specType?: boolean;
  categoryId: string;
  brandId?: string;
  description?: string;
  image?: string;
}
export interface StockAdjustment {
  requestNo: string;
  productId: string;
  delta: number;
  reason: string;
  resultingStock: number;
}

export interface ProductFavoriteRecord {
  id: string;
  userId: string;
  spuId: string;
  spuName: string | null;
  picUrl: string | null;
  price: string | null;
  createTime: string;
}
export interface ProductBrowseHistoryRecord {
  id: string;
  userId: string;
  spuId: string;
  spuName: string | null;
  picUrl: string | null;
  price: string | null;
  createTime: string;
  userDeleted: boolean;
}
