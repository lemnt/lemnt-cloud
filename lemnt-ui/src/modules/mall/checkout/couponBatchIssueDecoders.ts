import { decodeArray, decodeTemplate, positiveId } from './checkoutDecoders';
import {
  COUPON_ISSUE_REQUEST_NO,
  COUPON_ISSUE_RULE_HASH,
  validateCouponIssueTargets,
} from './couponBatchIssue';
import type { CouponBatchIssuePreview, CouponBatchIssueResult } from './types';

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('发券响应格式不合法');
  return value as Record<string, unknown>;
}

function ruleHash(value: unknown): string {
  if (typeof value !== 'string' || !COUPON_ISSUE_RULE_HASH.test(value))
    throw new Error('模板规则摘要不合法');
  return value;
}

export function decodeCouponIssuePreview(value: unknown): CouponBatchIssuePreview {
  const row = object(value);
  return {
    template: decodeTemplate(row.template),
    templateRuleHash: ruleHash(row.templateRuleHash),
  };
}

export function decodeCouponIssueResult(value: unknown): CouponBatchIssueResult {
  const row = object(value);
  if (typeof row.requestNo !== 'string' || !COUPON_ISSUE_REQUEST_NO.test(row.requestNo))
    throw new Error('发券请求编号不合法');
  const memberIds = decodeArray(row.memberIds, positiveId);
  const quantity = row.quantity;
  if (typeof quantity !== 'number') throw new Error('发券数量不合法');
  validateCouponIssueTargets(memberIds, quantity);
  const outcomes = decodeArray(row.outcomes, (item) => {
    const outcome = object(item);
    const memberId = positiveId(outcome.memberId);
    if (!memberIds.includes(memberId)) throw new Error('发券结果会员编号不匹配');
    const couponIds = decodeArray(outcome.couponIds, positiveId);
    const rejectionReason = outcome.rejectionReason == null ? null : outcome.rejectionReason;
    if (
      (rejectionReason !== null &&
        (typeof rejectionReason !== 'string' || !rejectionReason.trim())) ||
      (rejectionReason === null ? couponIds.length !== quantity : couponIds.length !== 0)
    )
      throw new Error('发券结果数量或失败原因不合法');
    return { memberId, couponIds, rejectionReason };
  });
  if (
    new Set(outcomes.map((item) => item.memberId)).size !== outcomes.length ||
    new Set(outcomes.flatMap((item) => item.couponIds)).size !==
      outcomes.reduce((count, item) => count + item.couponIds.length, 0)
  )
    throw new Error('发券结果存在重复编号');
  return {
    requestNo: row.requestNo,
    templateId: positiveId(row.templateId),
    templateRuleHash: ruleHash(row.templateRuleHash),
    memberIds,
    quantity,
    outcomes,
  };
}
