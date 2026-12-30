import { checkedParameters } from './productParameters';
import type {
  Brand,
  Category,
  Sku,
  Spu,
  StockAdjustment,
  TaxonomyStatus,
  ShelfStatus,
} from './types';
function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new Error('商品接口响应格式不合法');
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string') throw new Error('商品接口文本字段不合法');
  return value;
}
function optionalText(value: unknown): string | null {
  return value == null ? null : text(value);
}
export function decodeId(value: unknown): string {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return String(value);
  if (typeof value === 'string' && /^[1-9]\d*$/.test(value)) return value;
  throw new Error('商品接口编号不合法或已丢失精度');
}
function integer(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value))
    throw new Error('商品接口整数字段不合法');
  return value;
}
function taxonomyStatus(value: unknown): TaxonomyStatus {
  if (value !== 'ENABLED' && value !== 'DISABLED') throw new Error('未知分类或品牌状态');
  return value;
}
function shelfStatus(value: unknown): ShelfStatus {
  if (value !== 'ON_SHELF' && value !== 'OFF_SHELF') throw new Error('未知上下架状态');
  return value;
}
export function decodeCategory(value: unknown): Category {
  const row = record(value);
  return {
    id: decodeId(row.id),
    parentId: row.parentId == null ? null : decodeId(row.parentId),
    name: text(row.name),
    picUrl: optionalText(row.picUrl),
    sort: integer(row.sort),
    status: taxonomyStatus(row.status),
  };
}
export function decodeBrand(value: unknown): Brand {
  const row = record(value);
  return {
    id: decodeId(row.id),
    name: text(row.name),
    picUrl: optionalText(row.picUrl),
    description: optionalText(row.description),
    sort: integer(row.sort),
    status: taxonomyStatus(row.status),
  };
}
function optionalQuantity(value: unknown): string | null {
  if (value == null) return null;
  const result = text(value);
  if (!/^\d+(?:\.\d{1,6})?$/.test(result)) throw new Error('重量或体积响应不合法');
  return result;
}
function deliveryTypes(value: unknown): number[] {
  if (value == null) return [];
  if (
    !Array.isArray(value) ||
    value.some((item) => item !== 1 && item !== 2) ||
    new Set(value).size !== value.length
  )
    throw new Error('配送方式响应不合法');
  return value as number[];
}
/** SKU金额保持人民币元文本，避免管理端读取大金额丢精度。 */
function catalogPrice(value: unknown): string {
  const price = text(value);
  if (!/^\d+\.\d{2}$/.test(price)) throw new Error('商品接口金额必须为两位小数字符串');
  return price;
}
export function decodeSku(value: unknown): Sku {
  const row = record(value);
  const price = catalogPrice(row.price);
  if (row.visible != null && typeof row.visible !== 'boolean') throw Error('规格显示状态不合法');
  if (row.defaultSelected != null && typeof row.defaultSelected !== 'boolean')
    throw Error('默认规格状态不合法');
  const specs = Array.isArray(row.specs)
    ? row.specs.map((item) => {
        const property = record(item);
        const specId = property.specId == null ? null : decodeId(property.specId);
        const specValueId = property.specValueId == null ? null : decodeId(property.specValueId);
        if ((specId == null) !== (specValueId == null)) throw new Error('规格编号必须成对');
        return {
          specId,
          specName: text(property.specName),
          specValueId,
          specValueName: text(property.specValueName),
        };
      })
    : Object.entries(record(row.specs)).map(([specName, value]) => ({
        specId: null,
        specName,
        specValueId: null,
        specValueName: text(value),
      }));
  return {
    id: decodeId(row.id),
    visible: row.visible !== false,
    defaultSelected: row.defaultSelected === true,
    spuId: row.spuId == null ? null : decodeId(row.spuId),
    code: text(row.code),
    name: text(row.name),
    price,
    ...(row.marketPrice == null ? {} : { marketPrice: catalogPrice(row.marketPrice) }),
    ...(row.costPrice == null ? {} : { costPrice: catalogPrice(row.costPrice) }),
    ...(row.barCode == null ? {} : { barCode: text(row.barCode) }),
    ...(row.firstBrokeragePrice == null
      ? {}
      : { firstBrokeragePrice: catalogPrice(row.firstBrokeragePrice) }),
    ...(row.secondBrokeragePrice == null
      ? {}
      : { secondBrokeragePrice: catalogPrice(row.secondBrokeragePrice) }),
    stock: integer(row.stock),
    weight: optionalQuantity(row.weight),
    volume: optionalQuantity(row.volume),
    image: optionalText(row.image),
    specs,
    status: shelfStatus(row.status),
  };
}
export function decodeEditVersion(value: unknown): string {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return String(value);
  if (
    typeof value === 'string' &&
    /^(0|[1-9]\d{0,18})$/.test(value) &&
    BigInt(value) <= 9223372036854775807n
  )
    return value;
  throw new Error('商品编辑版本不合法');
}
export function decodeSpu(value: unknown): Spu {
  const row = record(value);
  const specType = row.specType;
  if (specType != null && typeof specType !== 'boolean') throw new Error('商品规格模式不合法');
  const subCommissionType = row.subCommissionType;
  if (subCommissionType != null && typeof subCommissionType !== 'boolean')
    throw new Error('商品分佣方式不合法');
  return {
    id: decodeId(row.id),
    ...(row.parameters == null ? {} : { parameters: checkedParameters(row.parameters) }),
    ...(row.editVersion == null ? {} : { editVersion: decodeEditVersion(row.editVersion) }),
    code: text(row.code),
    name: text(row.name),
    keyword: optionalText(row.keyword),
    introduction: optionalText(row.introduction),
    sliderPicUrls: row.sliderPicUrls == null ? [] : decodeList(row.sliderPicUrls, text),
    sort: row.sort == null ? null : integer(row.sort),
    ...(specType == null ? {} : { specType }),
    ...(subCommissionType == null ? {} : { subCommissionType }),
    ...(row.virtualSalesCount == null ? {} : { virtualSalesCount: integer(row.virtualSalesCount) }),
    ...(row.giveIntegral == null ? {} : { giveIntegral: integer(row.giveIntegral) }),
    ...(row.price == null ? {} : { price: catalogPrice(row.price) }),
    ...(row.marketPrice == null ? {} : { marketPrice: catalogPrice(row.marketPrice) }),
    ...(row.costPrice == null ? {} : { costPrice: catalogPrice(row.costPrice) }),
    ...(row.stock == null ? {} : { stock: integer(row.stock) }),
    ...(row.salesCount == null ? {} : { salesCount: integer(row.salesCount) }),
    ...(row.createTime == null ? {} : { createTime: text(row.createTime) }),
    deliveryTypes: deliveryTypes(row.deliveryTypes),
    deliveryTemplateId: row.deliveryTemplateId == null ? null : decodeId(row.deliveryTemplateId),
    categoryId: decodeId(row.categoryId),
    brandId: decodeId(row.brandId),
    description: optionalText(row.description),
    image: optionalText(row.image),
    status: row.status === 'RECYCLED' ? 'RECYCLED' : shelfStatus(row.status),
    skus: decodeList(row.skus, decodeSku),
  };
}
export function decodeList<T>(value: unknown, decode: (value: unknown) => T): T[] {
  if (!Array.isArray(value)) throw new Error('商品接口缺少列表字段');
  return value.map(decode);
}
export function decodeStockAdjustment(value: unknown): StockAdjustment {
  const row = record(value);
  return {
    requestNo: text(row.requestNo),
    productId: decodeId(row.productId),
    delta: integer(row.delta),
    reason: text(row.reason),
    resultingStock: integer(row.resultingStock),
  };
}
export function decodeTotal(value: unknown): number {
  const total = integer(value);
  if (total < 0) throw new Error('分页总数不能小于0');
  return total;
}
