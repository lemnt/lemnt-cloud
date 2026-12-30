export interface ProductParameter {
  name: string;
  value: string;
}
export const MAX_PRODUCT_PARAMETERS = 30;

/** 展示参数按输入排序，独立于 SKU 笛卡尔积。 */
export function checkedParameters(raw: unknown): ProductParameter[] {
  if (raw == null) return [];
  if (!Array.isArray(raw) || raw.length > MAX_PRODUCT_PARAMETERS) throw Error('商品参数最多 30 项');
  const names = new Set<string>();
  return raw.map((row) => {
    const name = typeof row?.name === 'string' ? row.name.trim() : '';
    const value = typeof row?.value === 'string' ? row.value.trim() : '';
    if (!name || name.length > 40 || !value || value.length > 200)
      throw Error('参数名限 1 至 40 字，参数值限 1 至 200 字');
    if (names.has(name)) throw Error('参数名不能重复：' + name);
    names.add(name);
    return { name, value };
  });
}

/** 复制的是当前资料快照，不建立联动；无论源数据如何都不覆盖草稿字段。 */
export function appendParameters(current: ProductParameter[], source: ProductParameter[]) {
  const existing = checkedParameters(current);
  const names = new Set(existing.map((row) => row.name));
  return checkedParameters([
    ...existing,
    ...checkedParameters(source).filter((row) => !names.has(row.name)),
  ]);
}
