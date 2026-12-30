/** 活动仅引用商品中心已存在的 SKU 编号，不生成规格组合或新 SKU。 */
export type PromotionSkuKind = 'seckill' | 'combination' | 'point' | 'discount';

export interface PromotionSkuRow {
  spuId?: string;
  skuId: string;
  seckillPrice?: string;
  combinationPrice?: string;
  exchangeCount?: number;
  point?: number;
  price?: string;
  stock?: number;
  expectedStock?: number;
  discountType?: 'PRICE' | 'PERCENT';
  discountPrice?: string | null;
  discountRate?: string;
}

function validId(id?: string) {
  return typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n;
}

export function validatePromotionSelection(
  kind: PromotionSkuKind,
  products?: readonly { skuId?: string; spuId?: string }[],
  spuId?: string,
) {
  if (kind !== 'discount' && !validId(spuId)) throw new Error('请选择活动商品');
  if (!products?.length) throw new Error('至少选择一个 SKU');
  const seen = new Set<string>();
  for (const row of products) {
    if (!validId(row.skuId) || (kind === 'discount' && !validId(row.spuId)))
      throw new Error('请选择有效的商品 SKU');
    if (seen.has(row.skuId!)) throw new Error('不能重复选择同一 SKU');
    seen.add(row.skuId!);
  }
}

function newSku(kind: PromotionSkuKind, spuId: string, skuId: string): PromotionSkuRow {
  if (kind === 'seckill') return { skuId, seckillPrice: '', stock: 1 };
  if (kind === 'combination') return { skuId, combinationPrice: '' };
  if (kind === 'point') return { skuId, exchangeCount: 1, point: 0, price: '0', stock: 1 };
  return { spuId, skuId, discountType: 'PERCENT', discountRate: '8' };
}

/** 修改当前商品的勾选，不覆盖其它商品及仍选中 SKU 的活动价/库存。 */
export function reconcilePromotionSelection(
  kind: PromotionSkuKind,
  spuId: string,
  rows: readonly PromotionSkuRow[],
  selected: readonly string[],
  available: readonly string[],
  drafts: readonly PromotionSkuRow[] = [],
): PromotionSkuRow[] {
  if (!validId(spuId)) throw new Error('请选择活动商品');
  const allowed = new Set(available);
  const selection = [...new Set(selected)];
  if (selection.some((id) => !validId(id) || !allowed.has(id)))
    throw new Error('只能选择当前商品的真实 SKU');
  const belongs = (row: PromotionSkuRow) => kind !== 'discount' || row.spuId === spuId;
  const previous = new Map([...drafts, ...rows].filter(belongs).map((row) => [row.skuId, row]));
  const others = rows.filter((row) => !belongs(row));
  return [
    ...others,
    ...selection.map((skuId) => ({ ...(previous.get(skuId) ?? newSku(kind, spuId, skuId)) })),
  ];
}

/** 未改变原活动关联时可继续编辑价格规则；新商品或新 SKU 仍必须经实际商品详情验证。 */
export function isOriginalPromotionSelection(
  kind: PromotionSkuKind,
  row: PromotionSkuRow,
  original: { spuId?: string; products?: readonly PromotionSkuRow[] },
  spuId?: string,
): boolean {
  return (original.products ?? []).some(
    (old) =>
      old.skuId === row.skuId &&
      (kind === 'discount' ? old.spuId === row.spuId : original.spuId === spuId),
  );
}
