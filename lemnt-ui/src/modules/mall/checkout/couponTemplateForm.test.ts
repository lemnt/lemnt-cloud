import { expect, it } from 'vitest';
import {
  COUPON_TEMPLATE_DEFAULTS,
  couponTemplateEditorValues,
  couponTemplatePayload,
  validateCouponBenefit,
  validateCouponIssuance,
  validateCouponScope,
} from './couponTemplateForm';
import type { CouponTemplate, CouponTemplateCreateRequest } from './types';

const base: CouponTemplateCreateRequest = {
  ...COUPON_TEMPLATE_DEFAULTS,
  code: ' COUPON ',
  name: ' 满减测试 ',
  threshold: 0,
  fixedAmount: 10.25,
  totalCount: 10,
  takeLimitCount: 1,
  takeType: 'USER',
  validityType: 'TERM',
  fixedStartTerm: 0,
  fixedEndTerm: 7,
};
const id = '9007199254740993';
const original: CouponTemplate = {
  id: '9007199254740994',
  code: 'COUPON',
  name: '已有模板',
  kind: 'FIXED',
  threshold: '0.00',
  fixedAmount: '10.25',
  discountPercent: null,
  discountLimit: null,
  totalCount: 10,
  issuedCount: 3,
  takeType: 'USER',
  takeLimitCount: 1,
  productScope: 'SPU_IDS',
  productScopeValues: [id],
  validityType: 'TERM',
  validFrom: null,
  validUntil: null,
  fixedStartTerm: 0,
  fixedEndTerm: 7,
  enabled: true,
};
const denied = { spu: false, category: false };
const granted = { spu: true, category: true };

it('第一步校验文本、门槛及当前优惠类型，不校验已隐藏的互斥字段', () => {
  expect(() => validateCouponBenefit({ ...base, discountPercent: -1 })).not.toThrow();
  expect(() => validateCouponBenefit({ ...base, code: '  ' })).toThrow('模板编码');
  expect(() => validateCouponBenefit({ ...base, threshold: -0.01 })).toThrow('门槛');
  expect(() => validateCouponBenefit({ ...base, fixedAmount: 1.234 })).toThrow('满减金额');
  expect(() => validateCouponBenefit({ ...base, fixedAmount: 0 })).toThrow('满减金额');
  expect(() =>
    validateCouponBenefit({ ...base, kind: 'PERCENT', discountPercent: 80 }),
  ).not.toThrow();
  expect(() => validateCouponBenefit({ ...base, kind: 'PERCENT', discountPercent: 0 })).toThrow(
    '支付百分比',
  );
  expect(() =>
    validateCouponBenefit({ ...base, kind: 'PERCENT', discountPercent: 100, discountLimit: 0 }),
  ).toThrow('最多优惠金额');
});

it('第二步执行用户券限领与总量联合约束，兼容后台券和不限数量', () => {
  expect(() => validateCouponIssuance({ ...base, totalCount: 0 })).toThrow('总发放数量');
  expect(() => validateCouponIssuance({ ...base, takeLimitCount: 0 })).toThrow('每人限领');
  expect(() => validateCouponIssuance({ ...base, takeLimitCount: 11 })).toThrow('限领数不能超过');
  expect(() => validateCouponIssuance({ ...base, totalCount: 2 }, 3)).toThrow('不能小于已发数量');
  expect(() =>
    validateCouponIssuance({ ...base, totalCount: -1, takeLimitCount: 99 }, 100),
  ).not.toThrow();
  expect(() => validateCouponIssuance({ ...base, takeLimitCount: -1 })).not.toThrow();
  expect(() =>
    validateCouponIssuance({ ...base, takeType: 'ADMIN', takeLimitCount: 11 }, 20),
  ).not.toThrow();
  expect(() => validateCouponIssuance({ ...base, totalCount: 2147483648 })).toThrow('总发放数量');
});

it('有效期严格右开并支持原始日期控件值，TERM 仅检验有效天数', () => {
  expect(() => validateCouponIssuance({ ...base, fixedStartTerm: -1 })).toThrow('天数');
  expect(() => validateCouponIssuance({ ...base, fixedEndTerm: 0 })).toThrow('天数');
  const date = {
    ...base,
    validityType: 'DATE' as const,
    validFrom: '2026-12-24 10:00:00',
    validUntil: '2026-12-25 10:00:00',
  };
  expect(() => validateCouponIssuance(date)).not.toThrow();
  expect(() => validateCouponIssuance({ ...date, validUntil: date.validFrom })).toThrow('过期时间');
  expect(() => validateCouponIssuance({ ...date, validFrom: null })).toThrow('过期时间');
  const raw = {
    ...date,
    validFrom: { format: () => date.validFrom },
    validUntil: { format: () => date.validUntil },
  };
  expect(() => validateCouponIssuance({ ...date, validFrom: '2026-02-30 10:00:00' })).toThrow(
    '过期时间',
  );
  expect(() => validateCouponIssuance(raw as unknown as CouponTemplateCreateRequest)).not.toThrow();
});

it('指定范围只接受有效且唯一的长整型编号；缺权限只可保留原关联', () => {
  const values = couponTemplateEditorValues(original);
  expect(() => validateCouponScope(values, denied, original)).not.toThrow();
  expect(() => validateCouponScope(values, denied)).toThrow('没有所选商品范围的查询权限');
  expect(() =>
    validateCouponScope({ ...values, productScopeValues: ['2'] }, denied, original),
  ).toThrow('不能变更关联');
  expect(() =>
    validateCouponScope({ ...values, productScope: 'CATEGORY_IDS' }, denied, original),
  ).toThrow('不能变更关联');
  expect(() => validateCouponScope({ ...values, productScopeValues: [] }, granted)).toThrow(
    '1至1000',
  );
  expect(() => validateCouponScope({ ...values, productScopeValues: [id, id] }, granted)).toThrow(
    '不得重复',
  );
  expect(() =>
    validateCouponScope({ ...values, productScopeValues: ['9223372036854775808'] }, granted),
  ).toThrow('编号');
  expect(() =>
    validateCouponScope({ ...values, productScope: 'ALL' }, denied, original),
  ).not.toThrow();
});

it('请求按当前优惠、日期模式、适用范围清理旧字段；原关联编号保持字符串精度', () => {
  const term = couponTemplatePayload({
    ...base,
    discountPercent: 80,
    discountLimit: 5,
    validFrom: '2026-12-24 00:00:00',
    validUntil: '2026-12-25 00:00:00',
    productScope: 'ALL',
    productScopeValues: [id],
  });
  expect(term).toMatchObject({
    code: 'COUPON',
    name: '满减测试',
    fixedAmount: 10.25,
    discountPercent: undefined,
    discountLimit: undefined,
    validFrom: null,
    validUntil: null,
    fixedStartTerm: 0,
    fixedEndTerm: 7,
    productScopeValues: [],
  });
  const fixedDate = couponTemplatePayload({
    ...base,
    kind: 'PERCENT',
    discountPercent: 80,
    validityType: 'DATE',
    validFrom: '2026-12-24 00:00:00',
    validUntil: '2026-12-25 00:00:00',
    productScope: 'SPU_IDS',
    productScopeValues: [id],
  });
  expect(fixedDate).toMatchObject({
    fixedAmount: undefined,
    discountPercent: 80,
    fixedStartTerm: null,
    fixedEndTerm: null,
    productScopeValues: [id],
    validFrom: '2026-12-24 00:00:00',
    validUntil: '2026-12-25 00:00:00',
  });
});
