import type { AdminStep } from '@/shared/components/AdminStepForm';
import type { CouponTemplate, CouponTemplateCreateRequest } from '../types';
import {
  validateCouponBenefit,
  validateCouponDistribution,
  validateCouponScope,
  validateCouponValidity,
  type CouponScopeAccess,
} from '../couponTemplateForm';

export function couponTemplateSteps(
  access: CouponScopeAccess,
  original?: CouponTemplate,
): AdminStep<CouponTemplateCreateRequest>[] {
  return [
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
      validate: validateCouponBenefit,
    },
    {
      title: '发放与适用范围',
      fields: ['totalCount', 'takeType', 'takeLimitCount', 'productScope', 'productScopeValues'],
      validate: (values) => {
        validateCouponDistribution(values, original?.issuedCount);
        validateCouponScope(values, access, original);
      },
    },
    {
      title: '有效期',
      fields: ['validityType', 'fixedStartTerm', 'fixedEndTerm', 'validFrom', 'validUntil'],
      validate: validateCouponValidity,
    },
  ];
}
