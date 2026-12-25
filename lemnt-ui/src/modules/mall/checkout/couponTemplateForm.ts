import { MAX_COUPON_AMOUNT } from './constants';
import { positiveId } from './checkoutDecoders';
import type { CouponTemplate, CouponTemplateCreateRequest } from './types';

const MAX_INT = 2147483647;
type Scope = NonNullable<CouponTemplateCreateRequest['productScope']>;
export interface CouponScopeAccess {
  spu: boolean;
  category: boolean;
}

export const COUPON_TEMPLATE_DEFAULTS: CouponTemplateCreateRequest = {
  code: '',
  name: '',
  kind: 'FIXED',
  threshold: 0,
  totalCount: 100,
  takeType: 'ADMIN',
  takeLimitCount: 1,
  productScope: 'ALL',
  productScopeValues: [],
  validityType: 'DATE',
  fixedStartTerm: 0,
  fixedEndTerm: 7,
  validFrom: null,
  validUntil: null,
};

export function couponTemplateEditorValues(template: CouponTemplate): CouponTemplateCreateRequest {
  return {
    code: template.code,
    name: template.name,
    kind: template.kind,
    threshold: Number(template.threshold),
    fixedAmount: template.fixedAmount == null ? undefined : Number(template.fixedAmount),
    discountPercent: template.discountPercent ?? undefined,
    discountLimit: template.discountLimit == null ? undefined : Number(template.discountLimit),
    totalCount: template.totalCount,
    description: template.description,
    takeType: template.takeType ?? 'ADMIN',
    takeLimitCount: template.takeLimitCount ?? 1,
    productScope: template.productScope ?? 'ALL',
    productScopeValues:
      (template.productScope ?? 'ALL') === 'ALL' ? [] : [...(template.productScopeValues ?? [])],
    validityType: template.validityType ?? 'DATE',
    fixedStartTerm: template.fixedStartTerm,
    fixedEndTerm: template.fixedEndTerm,
    validFrom: template.validFrom,
    validUntil: template.validUntil,
  };
}

function money(value: unknown, minimum: number) {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= MAX_COUPON_AMOUNT &&
    Number(value.toFixed(2)) === value
  );
}

function integer(value: unknown, min: number): value is number {
  return (
    typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= MAX_INT
  );
}

function limit(value: unknown): value is number {
  return value === -1 || integer(value, 1);
}

export function validateCouponBenefit(values: CouponTemplateCreateRequest) {
  if (!values.code?.trim() || values.code.length > 64)
    throw new Error('模板编码不能为空且不能超过64字');
  if (!values.name?.trim() || values.name.length > 100)
    throw new Error('名称不能为空且不能超过100字');
  if ((values.description?.length ?? 0) > 500) throw new Error('使用说明不能超过500字');
  if (!money(values.threshold, 0)) throw new Error('商品金额门槛须为非负金额，最多两位小数');
  if (values.kind === 'FIXED') {
    if (!money(values.fixedAmount, 0.01)) throw new Error('满减金额须为正数，最多两位小数');
  } else if (values.kind === 'PERCENT') {
    if (!integer(values.discountPercent, 1) || values.discountPercent > 100)
      throw new Error('支付百分比须为1至100的整数');
    if (values.discountLimit != null && !money(values.discountLimit, 0.01))
      throw new Error('最多优惠金额须为正数，最多两位小数');
  } else {
    throw new Error('优惠券类型不合法');
  }
}

/** 业务时间比较使用数据库时区的本地日期文字，不依赖浏览器 UTC 或夏令时转换。 */
function timestamp(value: unknown): string | undefined {
  const text =
    typeof value === 'string'
      ? value.replace('T', ' ')
      : value &&
          typeof value === 'object' &&
          'format' in value &&
          typeof value.format === 'function'
        ? String(value.format('YYYY-MM-DD HH:mm:ss'))
        : '';
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(text);
  if (!match) return undefined;
  const [year, month, day, hours, minutes, seconds] = match.slice(1).map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1 || hours > 23 || minutes > 59 || seconds > 59)
    return undefined;
  const maxDay = new Date(Date.UTC(year + 400, month, 0)).getUTCDate();
  return day <= maxDay ? text : undefined;
}

export function validateCouponDistribution(values: CouponTemplateCreateRequest, issuedCount = 0) {
  const total = values.totalCount;
  const perMember = values.takeLimitCount;
  if (!limit(total)) throw new Error('总发放数量须为正整数或-1');
  if (!limit(perMember)) throw new Error('每人限领须为正整数或-1');
  if (values.takeType !== 'USER' && values.takeType !== 'ADMIN' && values.takeType !== 'REGISTER')
    throw new Error('请选择领取方式');
  // CouponRules 仅对 USER 券限制总量/每人限领；修改模板同时遵循已发放数量。
  if (values.takeType === 'USER' && total !== -1) {
    if (perMember !== -1 && perMember > total) throw new Error('每人限领数不能超过发放总量');
    if (total < issuedCount) throw new Error('发放总量不能小于已发数量');
  }
}

export function validateCouponValidity(values: CouponTemplateCreateRequest) {
  if (values.validityType === 'DATE') {
    const from = timestamp(values.validFrom);
    const until = timestamp(values.validUntil);
    if (!from || !until || until <= from) throw new Error('过期时间必须晚于生效时间');
  } else if (values.validityType === 'TERM') {
    if (!integer(values.fixedStartTerm, 0) || !integer(values.fixedEndTerm, 1))
      throw new Error('领取后生效天数须为非负整数，有效天数须为正整数');
  } else {
    throw new Error('请选择有效期类型');
  }
}

export function validateCouponIssuance(values: CouponTemplateCreateRequest, issuedCount = 0) {
  validateCouponDistribution(values, issuedCount);
  validateCouponValidity(values);
}

export function canEditCouponScope(scope: Scope, access: CouponScopeAccess) {
  return scope === 'ALL' || (scope === 'SPU_IDS' ? access.spu : access.category);
}

/** 无商品中心权限的编辑者可保留模板原有关联，但不能新建或变更该类关联。 */
export function validateCouponScope(
  values: CouponTemplateCreateRequest,
  access: CouponScopeAccess,
  original?: CouponTemplate,
) {
  const scope = values.productScope;
  if (scope === 'ALL') return;
  if (scope !== 'SPU_IDS' && scope !== 'CATEGORY_IDS') throw new Error('请选择适用范围');
  const ids = values.productScopeValues ?? [];
  if (!ids.length || ids.length > 1000) throw new Error('指定范围须选择1至1000个编号');
  const normalized = ids.map(positiveId);
  if (new Set(normalized).size !== normalized.length) throw new Error('适用范围编号不得重复');
  if (!canEditCouponScope(scope, access)) {
    const old = original?.productScopeValues ?? [];
    if (
      original?.productScope !== scope ||
      old.length !== normalized.length ||
      !old.every((id, index) => id === normalized[index])
    )
      throw new Error('没有所选商品范围的查询权限，不能变更关联');
  }
}

/** 互斥字段只提交当前类型，全部范围不再携带旧关联。 */
export function couponTemplatePayload(
  values: CouponTemplateCreateRequest,
): CouponTemplateCreateRequest {
  return {
    ...values,
    code: values.code.trim(),
    name: values.name.trim(),
    fixedAmount: values.kind === 'FIXED' ? values.fixedAmount : undefined,
    discountPercent: values.kind === 'PERCENT' ? values.discountPercent : undefined,
    discountLimit: values.kind === 'PERCENT' ? values.discountLimit : undefined,
    validFrom: values.validityType === 'DATE' ? values.validFrom : null,
    validUntil: values.validityType === 'DATE' ? values.validUntil : null,
    fixedStartTerm: values.validityType === 'TERM' ? values.fixedStartTerm : null,
    fixedEndTerm: values.validityType === 'TERM' ? values.fixedEndTerm : null,
    productScopeValues:
      values.productScope === 'ALL' ? [] : (values.productScopeValues ?? []).map(positiveId),
  };
}
