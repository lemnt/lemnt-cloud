import type { PromotionSkuKind, PromotionSkuRow } from './promotionSkuSelection';
import type { ActivityEditorValues } from './types';

/** 金额与后端统一以元传输，计算用分的 BigInt，不经过浮点数。 */
export function previewCents(value: unknown): bigint | undefined {
  if (typeof value !== 'string' || !/^\d{1,17}(\.\d{1,2})?$/.test(value)) return undefined;
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

export function previewMoney(value: bigint): string {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

function validCount(value: unknown, min = 0): value is number {
  return (
    typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= 2147483647
  );
}

type RewardRow = NonNullable<ActivityEditorValues['rules']>[number];

export function rewardExample(
  condition: ActivityEditorValues['conditionType'],
  rows: readonly RewardRow[],
  amount: string,
  quantity: number | null,
) {
  const eligible = previewCents(amount);
  if (
    eligible === undefined ||
    !rows.length ||
    (condition !== 'PRICE' && condition !== 'COUNT') ||
    (condition === 'COUNT' && !validCount(quantity, 1))
  )
    return undefined;
  const basis = condition === 'COUNT' ? BigInt(quantity!) * 100n : eligible;
  let previous = 0n;
  let match: { row: RewardRow; index: number; discount: bigint } | undefined;
  for (const [index, row] of rows.entries()) {
    if (!row) return undefined;
    const limit = previewCents(row.limit),
      discount = previewCents(row.discountPrice);
    if (
      limit === undefined ||
      limit <= previous ||
      discount === undefined ||
      discount <= 0n ||
      (condition === 'COUNT' && limit % 100n !== 0n) ||
      (condition === 'PRICE' && discount > limit)
    )
      return undefined;
    previous = limit;
    if (basis >= limit) match = { row, index, discount: discount > eligible ? eligible : discount };
  }
  if (!match) return { discount: '0.00', remaining: previewMoney(eligible) };
  return {
    tier: match.index + 1,
    discount: previewMoney(match.discount),
    remaining: previewMoney(eligible - match.discount),
    row: match.row,
  };
}

/** 与服务端折扣按商品行向下取两位小数一致。这里只预览购买 1 件、不含其他优惠。 */
export function skuRuleExample(
  kind: PromotionSkuKind,
  row: PromotionSkuRow,
  original?: string,
): string {
  if (kind === 'point') {
    const cash = previewCents(row.price);
    if (cash === undefined || !validCount(row.point) || !validCount(row.exchangeCount, 1))
      return '待完善兑换规则';
    return `${row.point} 积分 + ¥${previewMoney(cash)} / 件`;
  }
  const base = previewCents(original);
  if (base === undefined) return '原价未读取，无法试算';
  let result: bigint | undefined;
  if (kind === 'discount') {
    if (row.discountType === 'PRICE') {
      const reduction = previewCents(row.discountPrice);
      if (reduction === undefined || reduction <= 0n || reduction >= base)
        return '减价须大于 0 且低于原价';
      result = base - reduction;
    } else if (
      row.discountType === 'PERCENT' &&
      /^\d(?:\.\d{1,3})?$/.test(row.discountRate ?? '')
    ) {
      const [whole, fraction = ''] = row.discountRate!.split('.');
      const rate = BigInt(whole + fraction.padEnd(3, '0'));
      if (rate > 0n && rate < 10000n) result = (base * rate) / 10000n;
    }
    if (result === undefined) return '待填写有效折扣';
  } else {
    result = previewCents(kind === 'seckill' ? row.seckillPrice : row.combinationPrice);
    if (result === undefined || result <= 0n || result >= base) return '活动价须大于 0 且低于原价';
  }
  return `¥${previewMoney(result)}（省 ¥${previewMoney(base - result)}）`;
}

/** 配置库存不是商品普通库存，也不承诺实际成交数量。 */
export function campaignStockExample(kind: 'seckill' | 'point', rows: readonly PromotionSkuRow[]) {
  if (!rows.length) return undefined;
  let stock = 0n,
    point = 0n,
    cash = 0n;
  for (const row of rows) {
    if (!row || !validCount(row.stock)) return undefined;
    stock += BigInt(row.stock);
    if (kind === 'point') {
      const amount = previewCents(row.price);
      if (amount === undefined || !validCount(row.point)) return undefined;
      point += BigInt(row.stock) * BigInt(row.point);
      cash += BigInt(row.stock) * amount;
    }
  }
  if (stock === 0n || stock > 2147483647n) return { stock: stock.toString(), valid: false };
  return {
    stock: stock.toString(),
    valid: true,
    point: point.toString(),
    cash: previewMoney(cash),
  };
}

export function bargainRuleExample(
  firstPrice: unknown,
  minPrice: unknown,
  minReduction: unknown,
  maxReduction: unknown,
  helpCount: unknown,
  perMemberCount: unknown,
) {
  const first = previewCents(firstPrice),
    min = previewCents(minPrice),
    low = previewCents(minReduction),
    high = previewCents(maxReduction);
  if (
    first === undefined ||
    min === undefined ||
    low === undefined ||
    high === undefined ||
    first <= min ||
    low > high ||
    high > first ||
    !validCount(helpCount, 1) ||
    !validCount(perMemberCount, 1)
  )
    return undefined;
  // 后端抽到 0 分时使用剩余可砍金额；不把零减免错误表示为固定不变。
  const floor = low === 0n || first - high < min ? min : first - high;
  const ceiling =
    low === 0n && high === 0n
      ? min
      : first - (low === 0n ? 1n : low) < min
        ? min
        : first - (low === 0n ? 1n : low);
  return {
    lowest: previewMoney(floor),
    highest: previewMoney(ceiling),
    helpCount,
    perMemberCount,
  };
}
