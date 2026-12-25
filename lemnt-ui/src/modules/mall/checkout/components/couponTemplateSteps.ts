import { positiveId } from '../checkoutDecoders';
import type { CouponTemplateCreateRequest } from '../types';
import type { AdminStep } from '@/shared/components/AdminStepForm';

const integer = (value: unknown, minimum: number) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum;
const unlimitedOrPositive = (value: unknown) => value === -1 || integer(value, 1);

/** Align advance-time validation with the actual template domain rules. */
export function validateCouponDistribution(values: CouponTemplateCreateRequest) {
  if (!unlimitedOrPositive(values.totalCount) || !unlimitedOrPositive(values.takeLimitCount))
    throw Error('总名额与每人限领须为正整数或 -1');
  if (
    values.takeType === 'USER' &&
    values.totalCount !== -1 &&
    values.takeLimitCount !== -1 &&
    values.takeLimitCount! > values.totalCount
  )
    throw Error('每人限领数不能超过自助领取总名额');
  if (values.productScope !== 'ALL') {
    const ids = values.productScopeValues;
    if (!ids?.length || ids.length > 1000 || new Set(ids).size !== ids.length)
      throw Error('请选择 1 到 1000 个不重复的适用编号');
    ids.forEach(positiveId);
  }
}

// Raw picker values are Dayjs; compare local business timestamps, not browser UTC conversions.
function timestamp(value: unknown) {
  if (typeof value === 'string') return value.replace('T', ' ');
  if (value && typeof value === 'object' && 'format' in value && typeof value.format === 'function')
    return String(value.format('YYYY-MM-DD HH:mm:ss'));
  return '';
}

export function validateCouponValidity(values: CouponTemplateCreateRequest) {
  if (values.validityType === 'TERM') {
    if (!integer(values.fixedStartTerm, 0) || !integer(values.fixedEndTerm, 1))
      throw Error('领取后生效天数不得为负，有效天数须大于 0');
    return;
  }
  const from = timestamp(values.validFrom);
  const until = timestamp(values.validUntil);
  if (
    !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(from) ||
    !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(until) ||
    until <= from
  )
    throw Error('过期时间必须晚于生效时间');
}

export function couponTemplatePayload(
  values: CouponTemplateCreateRequest,
): CouponTemplateCreateRequest {
  return {
    ...values,
    fixedAmount: values.kind === 'FIXED' ? values.fixedAmount : undefined,
    discountPercent: values.kind === 'PERCENT' ? values.discountPercent : undefined,
    discountLimit: values.kind === 'PERCENT' ? values.discountLimit : undefined,
    productScopeValues: values.productScope === 'ALL' ? [] : values.productScopeValues,
    validFrom: values.validityType === 'TERM' ? null : values.validFrom,
    validUntil: values.validityType === 'TERM' ? null : values.validUntil,
    fixedStartTerm: values.validityType === 'TERM' ? values.fixedStartTerm : null,
    fixedEndTerm: values.validityType === 'TERM' ? values.fixedEndTerm : null,
  };
}

export const couponTemplateSteps: AdminStep<CouponTemplateCreateRequest>[] = [
  {
    title: '基本信息与优惠',
    fields: [
      'code',
      'name',
      'kind',
      'threshold',
      'description',
      'fixedAmount',
      'discountPercent',
      'discountLimit',
    ],
  },
  {
    title: '发放与适用范围',
    fields: ['totalCount', 'takeType', 'takeLimitCount', 'productScope', 'productScopeValues'],
    validate: validateCouponDistribution,
  },
  {
    title: '有效期',
    fields: ['validityType', 'fixedStartTerm', 'fixedEndTerm', 'validFrom', 'validUntil'],
    validate: validateCouponValidity,
  },
];
