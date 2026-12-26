// 商品小计仅做展示（不含运费、营销或积分）；真正应付由服务端 quote 决定。
function cartSummary(rows) {
  let selectedCount = 0;
  let cents = 0n;
  let complete = true;
  for (const row of rows) {
    if (!row.selected || !row.sellable) continue;
    selectedCount += row.quantity;
    if (typeof row.unitPrice !== 'string' || !/^\d{1,17}\.\d{2}$/.test(row.unitPrice)) {
      complete = false;
      continue;
    }
    cents += BigInt(row.unitPrice.replace('.', '')) * BigInt(row.quantity);
  }
  return {
    selectedCount,
    cartSubtotal: complete
      ? String(cents / 100n) + '.' + String(cents % 100n).padStart(2, '0')
      : null,
  };
}
function cartPresentation(row) {
  let spuId = null;
  if (row.spuId != null) {
    const raw =
      typeof row.spuId === 'number' && Number.isSafeInteger(row.spuId)
        ? String(row.spuId)
        : row.spuId;
    if (
      typeof raw === 'string' &&
      /^[1-9]\d{0,18}$/.test(raw) &&
      BigInt(raw) <= 9223372036854775807n
    )
      spuId = raw;
  }
  return {
    ...(row.spuId != null ? { spuId } : {}),
    spuName: typeof row.spuName === 'string' ? row.spuName : '',
    specLabel: typeof row.specLabel === 'string' ? row.specLabel : '',
    picUrl:
      typeof row.picUrl === 'string' && /^https:\/\/[^\s]+$/.test(row.picUrl) ? row.picUrl : '',
  };
}
module.exports = { cartSummary, cartPresentation };
