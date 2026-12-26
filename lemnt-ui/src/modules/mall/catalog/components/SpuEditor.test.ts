import { expect, it } from 'vitest';
import { skuViewFor } from './SkuMatrixFields';
import { initialSpuValues, spuPayload, type SpuFormValues } from './SpuEditor';
import { cartesianSpecs, reconcileSkus } from '../skuMatrix';
import type { Spu } from '../types';

const group = {
  spec: { id: '10', name: '颜色' },
  values: [
    { id: '11', name: '红' },
    { id: '12', name: '蓝' },
  ],
};
const base = {
  ...initialSpuValues(),
  code: 'P1',
  name: '商品',
  keyword: '商品关键词',
  introduction: '简介',
  categoryId: '1',
  brandId: '2',
  deliveryTemplateId: '3',
  sliderPictures: [{ url: 'https://example.com/img.png' }],
} as SpuFormValues;

it('新增商品仅提交服务端字段，单规格不伪造字典值', () => {
  const payload = spuPayload(
    { ...base, skus: [{ code: 'S1', name: '默认', stock: 0, price: 0, specSelections: [] }] },
    [],
    false,
  );
  expect(payload).toMatchObject({
    code: 'P1',
    specType: false,
    sliderPicUrls: ['https://example.com/img.png'],
    skus: [{ code: 'S1', stock: 0, price: 0, specs: [] }],
  });
  expect(payload).not.toHaveProperty('sliderPictures');
  expect(payload.skus[0]).not.toHaveProperty('specSelections');
  expect(payload.skus[0]).not.toHaveProperty('id');
});

it('编辑商品保留旧 SKU 编号及其他属性，新增组合不带旧 ID；拒绝未生成的矩阵和重复编码', () => {
  const combinations = cartesianSpecs('multiple', [group]);
  const rows = reconcileSkus(combinations, [], [], '商品').map((row, i) => ({
    ...row,
    code: ` SKU-${i} `,
    price: 5.29,
    stock: 8,
    marketPrice: '12.34',
    weight: '0.123456',
    ...(i === 0 ? { id: '9223372036854775806' } : {}),
  }));
  const values = { ...base, specType: 'multiple' as const, skus: rows };
  const payload = spuPayload(values, [group], true);
  expect(payload).not.toHaveProperty('code');
  expect(payload.specType).toBe(true);
  expect(payload.skus[0]).toEqual({
    id: '9223372036854775806',
    code: 'SKU-0',
    name: '商品 红',
    stock: 8,
    price: 5.29,
    marketPrice: '12.34',
    weight: '0.123456',
    specs: [{ specId: '10', specValueId: '11' }],
  });
  expect(payload.skus[1]).not.toHaveProperty('id');
  expect(() => spuPayload({ ...values, skus: [rows[0]] }, [group], true)).toThrow('不一致');
  expect(() =>
    spuPayload({ ...values, skus: [rows[0], { ...rows[1], code: 'SKU-0' }] }, [group], true),
  ).toThrow('重复');
});

it('未知规格模式按真实 SKU 推断而非默认为单规格，保留历史规格快照', () => {
  const spu: Spu = {
    id: '1',
    code: 'P1',
    name: '历史商品',
    keyword: null,
    introduction: null,
    sliderPicUrls: [],
    sort: null,
    categoryId: '1',
    brandId: '2',
    image: null,
    description: null,
    status: 'OFF_SHELF',
    deliveryTypes: [1],
    deliveryTemplateId: '3',
    specType: null,
    skus: [
      {
        id: '8',
        spuId: '1',
        code: 'OLD',
        name: '原商品',
        stock: 5,
        price: '1.25',
        status: 'ON_SHELF',
        image: null,
        weight: null,
        volume: null,
        specs: [{ specId: null, specValueId: null, specName: '颜色', specValueName: '红' }],
      },
    ],
  };
  expect(initialSpuValues(spu)).toMatchObject({
    specType: 'multiple',
    skus: [
      {
        id: '8',
        price: 1.25,
        stock: 5,
        specSelections: [{ specName: '颜色', specValueName: '红' }],
      },
    ],
  });
});

it('规格校验按原始行号定位到对应页和字段组', () => {
  expect(skuViewFor(5, 'stock')).toEqual({ page: 1, group: '价格库存' });
  expect(skuViewFor(6, 'code')).toEqual({ page: 2, group: '编码图片' });
  expect(skuViewFor(9, 'image')).toEqual({ page: 2, group: '编码图片' });
  expect(skuViewFor(99, 'secondBrokeragePrice')).toEqual({ page: 17, group: '固定佣金' });
});

it('默认按全局比例，自动编码的多个规格不冲突，单独分佣按每件金额提交', () => {
  const skus = cartesianSpecs('multiple', [group]).map((specSelections) => ({
    specSelections,
    price: 10,
    stock: 1,
    firstBrokeragePrice: '1.20',
  }));
  const values = {
    ...base,
    code: undefined,
    brandId: undefined,
    keyword: '',
    specType: 'multiple' as const,
    skus,
  };
  const payload = spuPayload(values, [group], false);
  expect(payload.keyword).toBe(base.name);
  expect(payload.subCommissionType).toBe(false);
  expect(payload.skus[0]).not.toHaveProperty('firstBrokeragePrice');
  expect(payload.skus[0].code).toBeUndefined();
  expect(spuPayload({ ...values, subCommissionType: true }, [group], false).skus[0]).toMatchObject({
    firstBrokeragePrice: '1.20',
    secondBrokeragePrice: '0.00',
  });
  expect(skuViewFor(0, 'weight').group).toBe('物流');
});
