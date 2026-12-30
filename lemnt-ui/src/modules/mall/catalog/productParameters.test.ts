import { expect, it } from 'vitest';
import type { Spu } from './types';
import { checkedParameters, appendParameters } from './productParameters';
import { initialSpuValues, spuPayload, type SpuFormValues } from './components/SpuEditor';

it('按序存储展示参数；复制去重保留当前值且不修改来源', () => {
  const current = [{ name: ' 材质 ', value: '棉' }],
    source = [
      { name: '材质', value: '麻' },
      { name: '产地', value: ' 杭州 ' },
    ];
  expect(appendParameters(current, source)).toEqual([
    { name: '材质', value: '棉' },
    { name: '产地', value: '杭州' },
  ]);
  expect(current[0].name).toBe(' 材质 ');
  expect(source[1].value).toBe(' 杭州 ');
});
it('拒绝残缺、重复或超量参数并保留历史未配置', () => {
  expect(checkedParameters(undefined)).toEqual([]);
  for (const bad of [
    null,
    {},
    'bad',
    { name: '材质', value: ' ' },
    { name: 'A'.repeat(41), value: 'B' },
  ])
    expect(() => checkedParameters([bad])).toThrow();
  expect(() =>
    checkedParameters([
      { name: 'a ', value: '1' },
      { name: 'a', value: '2' },
    ]),
  ).toThrow('重复');
  expect(() =>
    checkedParameters(Array.from({ length: 31 }, (_, i) => ({ name: String(i), value: 'x' }))),
  ).toThrow('30');
});
it('实际编辑提交 [] 清空，默认新建不改变旧草稿请求摘要，参数不产生 SKU', () => {
  const v = {
    ...initialSpuValues(),
    name: '布料',
    categoryId: '1',
    skus: [{ price: 0, stock: 0, specSelections: [] }],
  } as SpuFormValues;
  expect(spuPayload({ ...v, parameters: [] }, [], false)).not.toHaveProperty('parameters');
  expect(spuPayload({ ...v, parameters: [] }, [], true)).toHaveProperty('parameters', []);
  const result = spuPayload({ ...v, parameters: [{ name: ' 成分 ', value: ' 棉 ' }] }, [], false);
  expect(result.parameters).toEqual([{ name: '成分', value: '棉' }]);
  expect(result.skus).toHaveLength(1);
  expect(result.skus[0].specs).toEqual([]);
});

it('表单不编辑或提交历史虚拟销量；旧草稿残留字段也不会写回', () => {
  const legacy = {
    virtualSalesCount: 950,
    categoryId: '1',
    deliveryTypes: [2],
    sliderPicUrls: [],
    skus: [],
  } as unknown as Spu;
  expect(initialSpuValues(legacy)).not.toHaveProperty('virtualSalesCount');
  expect(initialSpuValues()).not.toHaveProperty('virtualSalesCount');
  const stale = {
    ...initialSpuValues(),
    virtualSalesCount: 950,
    name: '鞋子',
    categoryId: '1',
    skus: [{ price: 1, stock: 1, specSelections: [] }],
  } as SpuFormValues;
  for (const editing of [false, true])
    expect(spuPayload(stale, [], editing)).not.toHaveProperty('virtualSalesCount');
});
