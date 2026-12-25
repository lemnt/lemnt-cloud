import { positiveId } from './checkoutDecoders';
import type { CouponBatchIssueRequest, CouponBatchIssueResult } from './types';

export const COUPON_BATCH_LIMITS = { members: 20, perMember: 10, coupons: 100 } as const;
export const COUPON_ISSUE_REQUEST_NO =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export const COUPON_ISSUE_RULE_HASH = /^[a-f0-9]{64}$/;

export function parseCouponMemberIds(value: string): string[] {
  const ids = value
    .trim()
    .split(/[\s,，;；]+/)
    .filter(Boolean)
    .map(positiveId);
  validateCouponIssueTargets(ids, 1);
  return ids;
}

export function validateCouponIssueTargets(memberIds: string[], quantity: number) {
  if (
    memberIds.length < 1 ||
    memberIds.length > COUPON_BATCH_LIMITS.members ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > COUPON_BATCH_LIMITS.perMember ||
    memberIds.length * quantity > COUPON_BATCH_LIMITS.coupons
  )
    throw new Error('每批限 1–20 人，每人 1–10 张，合计不超过 100 张');
  memberIds.forEach(positiveId);
  if (new Set(memberIds).size !== memberIds.length) throw new Error('目标会员编号重复');
}

export function newCouponIssueRequestNo() {
  // getRandomValues also works on internal HTTP deployment where randomUUID can be unavailable.
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return (
    hex.slice(0, 8) +
    '-' +
    hex.slice(8, 12) +
    '-' +
    hex.slice(12, 16) +
    '-' +
    hex.slice(16, 20) +
    '-' +
    hex.slice(20)
  );
}

export function sameCouponIssueRequest(a: CouponBatchIssueRequest, b: CouponBatchIssueRequest) {
  return (
    a.requestNo === b.requestNo &&
    a.templateId === b.templateId &&
    a.templateRuleHash === b.templateRuleHash &&
    a.quantity === b.quantity &&
    a.memberIds.length === b.memberIds.length &&
    a.memberIds.every((id, index) => id === b.memberIds[index])
  );
}

export function couponIssueSummary(result: CouponBatchIssueResult) {
  return {
    successfulMembers: result.outcomes.filter((item) => !item.rejectionReason).length,
    rejectedMembers: result.outcomes.filter((item) => item.rejectionReason !== null).length,
    issuedCoupons: result.outcomes.reduce((count, item) => count + item.couponIds.length, 0),
    pendingMembers: result.memberIds.length - result.outcomes.length,
  };
}
