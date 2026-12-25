import { expect, it } from 'vitest';
import { couponTemplateSteps } from './couponTemplateSteps';
import { couponTemplatePayload, validateCouponValidity } from '../couponTemplateForm';
import type { CouponTemplateCreateRequest } from '../types';

const values: CouponTemplateCreateRequest = {
  code: 'A',
  name: '券',
  kind: 'FIXED',
  threshold: 0,
  fixedAmount: 5,
  totalCount: 10,
  takeType: 'USER',
  takeLimitCount: 1,
  productScope: 'SPU_IDS',
  productScopeValues: ['9223372036854775807'],
  validityType: 'DATE',
  validFrom: '2026-12-25 10:00:00',
  validUntil: '2026-12-26 10:00:00',
};

it('三个步骤使用同一业务表单，限领、数量及精确范围与服务端对齐', () => {
  const steps = couponTemplateSteps({ spu: true, category: true });
  const validateCouponDistribution = steps[1].validate!;
  expect(steps).toHaveLength(3);
  expect(() => validateCouponDistribution(values)).not.toThrow();
  for (const patch of [
    { totalCount: 0 },
    { takeLimitCount: 11 },
    { productScopeValues: [] },
    { productScopeValues: ['9223372036854775808'] },
    { productScopeValues: ['5', '5'] },
  ])
    expect(() => validateCouponDistribution({ ...values, ...patch })).toThrow();
  expect(() => validateCouponDistribution({ ...values, takeLimitCount: -1 })).not.toThrow();
});

it('固定日期右开边界和领取后有效天数明确，类型切换不提交旧规则', () => {
  expect(() => validateCouponValidity(values)).not.toThrow();
  expect(() => validateCouponValidity({ ...values, validUntil: values.validFrom })).toThrow();
  expect(() =>
    validateCouponValidity({ ...values, validityType: 'TERM', fixedStartTerm: 0, fixedEndTerm: 1 }),
  ).not.toThrow();
  expect(() =>
    validateCouponValidity({ ...values, validityType: 'TERM', fixedStartTerm: 0, fixedEndTerm: 0 }),
  ).toThrow();
  const payload = couponTemplatePayload({
    ...values,
    productScope: 'ALL',
    validityType: 'TERM',
    fixedStartTerm: 0,
    fixedEndTerm: 7,
    discountPercent: 80,
  });
  expect(payload).toMatchObject({
    productScopeValues: [],
    validFrom: null,
    validUntil: null,
    fixedStartTerm: 0,
    fixedEndTerm: 7,
    discountPercent: undefined,
  });
});
