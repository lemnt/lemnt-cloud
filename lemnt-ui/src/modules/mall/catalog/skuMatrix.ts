import { editablePrice, selectedSpecs } from './catalogValidation';
import type { Sku } from './types';

export const MAX_SKUS = 100;
export const MAX_SPEC_GROUPS = 10;
export type SpecMode = 'single' | 'multiple';
export interface SpecOption {
  id: string;
  name: string;
}
export interface SpecGroup {
  spec?: SpecOption;
  values: SpecOption[];
}
export interface SpecSelection {
  specId?: string;
  specValueId?: string;
  specName?: string;
  specValueName?: string;
}
export interface SkuFormValues {
  visible?: boolean;
  defaultSelected?: boolean;
  id?: string;
  code?: string;
  price?: number;
  marketPrice?: string;
  costPrice?: string;
  barCode?: string;
  firstBrokeragePrice?: string;
  secondBrokeragePrice?: string;
  stock: number;
  image?: string;
  weight?: string;
  volume?: string;
  specSelections: SpecSelection[];
}

export function skuValues(sku: Sku): SkuFormValues {
  return {
    id: sku.id,
    visible: sku.visible !== false,
    defaultSelected: sku.defaultSelected === true,
    code: sku.code,
    price: editablePrice(sku.price),
    marketPrice: sku.marketPrice ?? undefined,
    costPrice: sku.costPrice ?? undefined,
    barCode: sku.barCode ?? undefined,
    firstBrokeragePrice: sku.firstBrokeragePrice,
    secondBrokeragePrice: sku.secondBrokeragePrice,
    stock: sku.stock,
    image: sku.image ?? undefined,
    weight: sku.weight ?? undefined,
    volume: sku.volume ?? undefined,
    // Retain legacy names even when no dictionary ID is available.
    specSelections: sku.specs.map((row) => ({
      specId: row.specId ?? undefined,
      specValueId: row.specValueId ?? undefined,
      specName: row.specName,
      specValueName: row.specValueName,
    })),
  };
}

export function groupsFromSkus(rows: SkuFormValues[]): SpecGroup[] {
  const groups = new Map<string, SpecGroup>();
  for (const row of rows) {
    for (const selection of row.specSelections ?? []) {
      if (!selection.specId) continue;
      const group = groups.get(selection.specId) ?? {
        spec: { id: selection.specId, name: selection.specName ?? selection.specId },
        values: [],
      };
      if (selection.specValueId && !group.values.some((item) => item.id === selection.specValueId))
        group.values.push({
          id: selection.specValueId,
          name: selection.specValueName ?? selection.specValueId,
        });
      groups.set(selection.specId, group);
    }
  }
  return [...groups.values()];
}

/** One canonical key per set of dictionary IDs, never based on display names or order. */
export function combinationKey(selections: SpecSelection[]): string {
  const ids = selectedSpecs(selections);
  return JSON.stringify(
    ids
      .map(({ specId, specValueId }) => [specId, specValueId])
      .sort(([left], [right]) => left.localeCompare(right)),
  );
}

export function cartesianSpecs(mode: SpecMode, groups: SpecGroup[]): SpecSelection[][] {
  if (mode === 'single') return [[]];
  if (!groups.length || groups.length > MAX_SPEC_GROUPS)
    throw new Error('多规格商品请选择 1 至 10 个规格项');
  let combinations: SpecSelection[][] = [[]];
  const ids = new Set<string>();
  for (const { spec, values } of groups) {
    if (!spec || !values.length) throw new Error('请为每个规格选择至少一个规格值');
    if (ids.has(spec.id)) throw new Error('不能重复选择规格项');
    ids.add(spec.id);
    if (new Set(values.map((value) => value.id)).size !== values.length)
      throw new Error('不能重复选择规格值');
    if (combinations.length * values.length > MAX_SKUS)
      throw new Error('规格组合超过 100 个 SKU，请减少规格值');
    combinations = combinations.flatMap((prefix) =>
      values.map((value) => [
        ...prefix,
        {
          specId: spec.id,
          specName: spec.name,
          specValueId: value.id,
          specValueName: value.name,
        },
      ]),
    );
  }
  combinations.forEach(combinationKey);
  return combinations;
}

export function skuLabel(selections: SpecSelection[]) {
  return selections.length
    ? selections.map((item) => item.specValueName ?? item.specValueId ?? '未关联').join(' / ')
    : '默认规格';
}

export function hasLegacySpecs(row: SkuFormValues) {
  return (row.specSelections ?? []).some((item) => !item.specId || !item.specValueId);
}

/** Only explicitly selected dictionary options with identical legacy snapshots may bind old IDs. */
function legacyMatch(old: SpecSelection[], next: SpecSelection[]) {
  if (old.length !== next.length) return false;
  return old.every((item) =>
    next.some(
      (candidate) =>
        (item.specId ? item.specId === candidate.specId : item.specName === candidate.specName) &&
        (item.specValueId
          ? item.specValueId === candidate.specValueId
          : item.specValueName === candidate.specValueName),
    ),
  );
}

/** Current rows take priority; cached removed drafts allow undo by reselecting a combination. */
export function reconcileSkus(
  combinations: SpecSelection[][],
  current: SkuFormValues[],
  cached: SkuFormValues[],
): SkuFormValues[] {
  const candidates = [...current, ...cached];
  const consumed = new Set<SkuFormValues>();
  const retainedIds = new Set<string>();
  let preferred: SkuFormValues | undefined;
  const result = combinations.map((selections): SkuFormValues => {
    const key = combinationKey(selections);
    const available = candidates.filter(
      (row) => !consumed.has(row) && (!row.id || !retainedIds.has(row.id)),
    );
    const exact = available.find(
      (row) => !hasLegacySpecs(row) && combinationKey(row.specSelections ?? []) === key,
    );
    const legacy = exact
      ? []
      : available.filter(
          (row) => hasLegacySpecs(row) && legacyMatch(row.specSelections, selections),
        );
    if (new Set(legacy.map((row) => row.id)).size > 1)
      throw new Error('历史规格存在歧义，不能自动绑定 SKU');
    const previous = exact ?? legacy[0];
    if (previous) {
      consumed.add(previous);
      if (previous.id) retainedIds.add(previous.id);
      const next = {
        ...previous,
        specSelections: selections,
      };
      if (
        next.defaultSelected &&
        next.visible !== false &&
        (!preferred || current.includes(previous))
      )
        preferred = next;
      return next;
    }
    return { stock: 0, specSelections: selections };
  });
  // 恢复移除的草稿时，优先保留仍在表内的默认规格。
  return result.map((row) =>
    row.defaultSelected && row !== preferred ? { ...row, defaultSelected: false } : row,
  );
}

/** Reject stale matrices even if the count is unchanged (e.g. red replaced by blue). */
export function matrixMatches(combinations: SpecSelection[][], rows: SkuFormValues[]) {
  if (combinations.length !== rows.length || rows.some(hasLegacySpecs)) return false;
  const expected = new Set(combinations.map(combinationKey));
  const actual = new Set(rows.map((row) => combinationKey(row.specSelections ?? [])));
  return actual.size === expected.size && [...actual].every((key) => expected.has(key));
}

/** 同时满足所有已选规格才写入，空值跳过，零值有效，已有库存通过库存调整维护。 */
export function batchSkuFields(
  rows: SkuFormValues[],
  filters: Record<string, string | undefined>,
  values: Partial<SkuFormValues>,
) {
  const entries = Object.entries(values).filter(([, value]) => value != null && value !== '');
  return rows.flatMap((row, index) => {
    if (
      !Object.entries(filters).every(
        ([id, value]) =>
          !value ||
          row.specSelections.some((item) => item.specId === id && item.specValueId === value),
      )
    )
      return [];
    return entries
      .filter(([key]) => key !== 'stock' || !row.id)
      .map(([key, value]) => ({
        name: ['skus', index, key],
        value,
        errors: [],
        warnings: [],
      }));
  });
}
