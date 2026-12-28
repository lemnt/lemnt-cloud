import { describe, expect, it } from 'vitest';
import {
  batchSkuFields,
  cartesianSpecs,
  combinationKey,
  groupsFromSkus,
  matrixMatches,
  reconcileSkus,
  type SkuFormValues,
  type SpecGroup,
} from './skuMatrix';

const color = {
  spec: { id: '9223372036854775807', name: '颜色' },
  values: [
    { id: '101', name: '红' },
    { id: '102', name: '蓝' },
  ],
};
const size = {
  spec: { id: '2', name: '尺码' },
  values: [
    { id: '201', name: 'S' },
    { id: '202', name: 'M' },
    { id: '203', name: 'L' },
  ],
};
const material = {
  spec: { id: '3', name: '材质' },
  values: [
    { id: '301', name: '棉' },
    { id: '302', name: '麻' },
  ],
};

describe('商品规格笛卡尔积', () => {
  it('多规格 2×3×2 生成 12 个唯一组合，保留长整型字典编号字符串', () => {
    const matrix = cartesianSpecs('multiple', [color, size, material]);
    expect(matrix).toHaveLength(12);
    expect(new Set(matrix.map(combinationKey)).size).toBe(12);
    expect(matrix[0].map((row) => row.specId)).toEqual(['9223372036854775807', '2', '3']);
    expect(matrix[0].map((row) => row.specValueName)).toEqual(['红', 'S', '棉']);
    expect(matrix.at(-1)?.map((row) => row.specValueName)).toEqual(['蓝', 'L', '麻']);
  });

  it('单规格仅生成一个不含字典值的 SKU，拒绝空、重复、超限规格配置', () => {
    expect(cartesianSpecs('single', [color])).toEqual([[]]);
    expect(() => cartesianSpecs('multiple', [])).toThrow('1 至 10');
    expect(() => cartesianSpecs('multiple', [{ values: [] }])).toThrow('至少一个');
    expect(() => cartesianSpecs('multiple', [color, color])).toThrow('重复选择规格项');
    expect(() =>
      cartesianSpecs('multiple', [{ ...color, values: [color.values[0], color.values[0]] }]),
    ).toThrow('重复选择规格值');
    expect(() =>
      cartesianSpecs('multiple', [{ ...color, values: [{ id: '0', name: '无效' }] }]),
    ).toThrow();
    const large = (id: string, length: number): SpecGroup => ({
      spec: { id, name: id },
      values: Array.from({ length }, (_, i) => ({ id: String(i + 1000), name: String(i) })),
    });
    expect(cartesianSpecs('multiple', [large('1', 10), large('2', 10)])).toHaveLength(100);
    expect(() => cartesianSpecs('multiple', [large('1', 10), large('2', 11)])).toThrow('超过 100');
    expect(() =>
      cartesianSpecs(
        'multiple',
        Array.from({ length: 11 }, (_, i) => large(String(i + 1), 1)),
      ),
    ).toThrow('1 至 10');
  });

  it('规格顺序与字典改名不改变已有 SKU 身份，扩展时保留全部原属性', () => {
    const original: SkuFormValues = {
      id: '9223372036854775806',
      code: 'ORIGINAL',
      price: 9.99,
      stock: 73,
      marketPrice: '19.90',
      costPrice: '5.10',
      barCode: '00123',
      weight: '0.123456',
      volume: '0.001',
      image: 'sku.png',
      firstBrokeragePrice: '0.50',
      secondBrokeragePrice: '0.25',
      specSelections: cartesianSpecs('multiple', [color, size])[0],
    };
    const groups = [{ ...color, spec: { ...color.spec, name: '颜色已改名' } }, size];
    const matrix = cartesianSpecs('multiple', [groups[1], groups[0]]);
    const rows = reconcileSkus(matrix, [original], []);
    expect(rows).toHaveLength(6);
    expect(rows[0]).toEqual({ ...original, specSelections: matrix[0] });
    expect(rows[1]).toMatchObject({ stock: 0, specSelections: matrix[1] });
    expect(rows[1].id).toBeUndefined();
    expect(rows[1].price).toBeUndefined();
    expect(rows[1].code).toBeUndefined();
    expect(matrixMatches(matrix, rows)).toBe(true);
    expect(groupsFromSkus(rows).map((group) => group.values.length)).toEqual([3, 2]);

    const reduced = cartesianSpecs('multiple', [{ ...color, values: [color.values[1]] }, size]);
    const next = reconcileSkus(reduced, rows, []);
    expect(next.some((row) => row.id === original.id)).toBe(false);
    // Re-add a removed combination before saving: original ID and edited values survive.
    const restored = reconcileSkus(matrix, next, rows);
    expect(restored.find((row) => row.id === original.id)).toEqual(rows[0]);
  });

  it('不把同数量的新组合误认为已生成，也不允许重复 SKU 组合', () => {
    const original = cartesianSpecs('multiple', [color]);
    const rows = reconcileSkus(original, [], []);
    const replacement = cartesianSpecs('multiple', [
      { ...color, values: [color.values[0], { id: '103', name: '绿' }] },
    ]);
    expect(matrixMatches(replacement, rows)).toBe(false);
    expect(matrixMatches(original, [rows[0], rows[0]])).toBe(false);
  });

  it('历史无 ID 的规格仅在选中相同唯一字典名称和值时关联，避免错误覆盖', () => {
    const old: SkuFormValues = {
      id: '93',
      code: 'OLD',
      price: 8,
      stock: 17,
      specSelections: [{ specName: '颜色', specValueName: '红' }],
    };
    const combinations = cartesianSpecs('multiple', [color]);
    expect(matrixMatches(combinations, [old])).toBe(false);
    const rows = reconcileSkus(combinations, [old], []);
    expect(rows[0]).toMatchObject({ id: '93', price: 8, stock: 17, code: 'OLD' });
    expect(rows[1].id).toBeUndefined();
    expect(() => reconcileSkus(combinations, [old, { ...old, id: '94' }], [])).toThrow(
      '历史规格存在歧义',
    );
    expect(reconcileSkus(cartesianSpecs('single', []), [old], [])[0].id).toBeUndefined();
  });
});

it('按颜色和尺码批量修改，只写入匹配行，支持零值和原库存保护', () => {
  const rows = cartesianSpecs('multiple', [color, size]).map((specSelections, index) => ({
    specSelections,
    stock: 10,
    id: index === 0 ? '1' : undefined,
  }));
  const filters = { [color.spec.id]: '101', [size.spec.id]: '201' };
  expect(
    batchSkuFields(rows, filters, { price: 0, costPrice: undefined, image: '', stock: 0 }),
  ).toEqual([{ name: ['skus', 0, 'price'], value: 0, errors: [], warnings: [] }]);
  expect(
    batchSkuFields(rows, { [size.spec.id]: '201' }, { stock: 0 }).map((item) => item.name),
  ).toEqual([['skus', 3, 'stock']]);
  expect(batchSkuFields(rows, {}, { marketPrice: '28.50' })).toHaveLength(6);
});
