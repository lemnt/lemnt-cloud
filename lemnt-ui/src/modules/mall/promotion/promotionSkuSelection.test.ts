import { describe, expect, it } from 'vitest';
import {
  reconcilePromotionSelection,
  isOriginalPromotionSelection,
  validatePromotionSelection,
  type PromotionSkuRow,
} from './promotionSkuSelection';

const spu = '9223372036854775807';
const ids = ['9007199254740993', '9007199254740994', '9007199254740995'];

describe('活动只选择已有 SKU', () => {
  it('选择既有长编号且去重，不生成编号或创建商品；保留既有价格库存', () => {
    const old = { skuId: ids[0], seckillPrice: '0.01', stock: 17 };
    const next = reconcilePromotionSelection('seckill', spu, [old], [ids[0], ids[1], ids[1]], ids);
    expect(next).toEqual([old, { skuId: ids[1], seckillPrice: '', stock: 1 }]);
    expect(() => validatePromotionSelection('seckill', next, spu)).not.toThrow();
    expect(() => reconcilePromotionSelection('seckill', spu, next, ['999'], ids)).toThrow(
      '真实 SKU',
    );
  });

  it('多个 SPU 的折扣行互不覆盖，重选恢复原配置，不为新行继承旧金额', () => {
    const a = { spuId: spu, skuId: ids[0], discountType: 'PRICE', discountPrice: '2.53' } as const;
    const b = {
      spuId: '2',
      skuId: ids[1],
      discountType: 'PERCENT',
      discountRate: '8.123',
    } as const;
    const selected = reconcilePromotionSelection(
      'discount',
      spu,
      [a, b],
      [ids[0], ids[2]],
      [ids[0], ids[2]],
    );
    expect(selected).toEqual([
      b,
      a,
      { spuId: spu, skuId: ids[2], discountType: 'PERCENT', discountRate: '8' },
    ]);
    const reduced = reconcilePromotionSelection('discount', spu, selected, [], [ids[0], ids[2]]);
    expect(reduced).toEqual([b]);
    expect(
      reconcilePromotionSelection('discount', spu, reduced, [ids[0]], [ids[0], ids[2]], selected),
    ).toEqual([b, a]);
  });

  it('拼团及积分新增行满足旧接口默认值，已编辑行重选不丢失积分、库存和金额文本', () => {
    expect(reconcilePromotionSelection('combination', spu, [], [ids[0]], ids)).toEqual([
      { skuId: ids[0], combinationPrice: '' },
    ]);
    const point: PromotionSkuRow = {
      skuId: ids[0],
      exchangeCount: 2,
      point: 500,
      price: '0.00',
      stock: 10,
    };
    expect(reconcilePromotionSelection('point', spu, [point], [ids[0], ids[1]], ids)).toEqual([
      point,
      { skuId: ids[1], exchangeCount: 1, point: 0, price: '0', stock: 1 },
    ]);
  });

  it('拒绝空选择、重复 SKU、错误商品 ID 和溢出 Java Long 的编号', () => {
    expect(() => validatePromotionSelection('point', [], spu)).toThrow('至少选择');
    expect(() => validatePromotionSelection('combination', [{ skuId: ids[0] }], '')).toThrow(
      '活动商品',
    );
    expect(() => validatePromotionSelection('discount', [{ skuId: ids[0] }])).toThrow('有效');
    expect(() =>
      validatePromotionSelection('point', [{ skuId: '9223372036854775808' }], spu),
    ).toThrow('有效');
    expect(() =>
      validatePromotionSelection('discount', [
        { spuId: '1', skuId: ids[0] },
        { spuId: '2', skuId: ids[0] },
      ]),
    ).toThrow('重复');
  });
});

it('无商品详情权限时只保留原活动商品与 SKU 关联，不放开新 SKU', () => {
  const old = { skuId: ids[0], combinationPrice: '9.00' };
  const original = { spuId: spu, products: [old] };
  expect(
    isOriginalPromotionSelection(
      'combination',
      { ...old, combinationPrice: '8.88' },
      original,
      spu,
    ),
  ).toBe(true);
  expect(
    isOriginalPromotionSelection('combination', { ...old, skuId: ids[1] }, original, spu),
  ).toBe(false);
  expect(isOriginalPromotionSelection('combination', old, original, '2')).toBe(false);
  expect(
    isOriginalPromotionSelection(
      'discount',
      { spuId: '1', skuId: ids[0] },
      { products: [{ spuId: '2', skuId: ids[0] }] },
    ),
  ).toBe(false);
});
