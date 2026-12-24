import { expect, it } from 'vitest';
import {
  COUPON_ISSUE_REQUEST_NO,
  couponIssueSummary,
  newCouponIssueRequestNo,
  parseCouponMemberIds,
  sameCouponIssueRequest,
  validateCouponIssueTargets,
} from './couponBatchIssue';
import { decodeCouponIssueResult } from './couponBatchIssueDecoders';
import type { CouponBatchIssueRequest } from './types';

const request: CouponBatchIssueRequest = {
  templateId: '9223372036854775807',
  requestNo: '80c172dd-adda-4f5e-8856-3738bd554f68',
  templateRuleHash: '1'.repeat(64),
  memberIds: ['9007199254740993', '9007199254740994', '9007199254740995'],
  quantity: 2,
};

it('保留精确会员编号，拒绝空集合、重复及超限批次', () => {
  expect(parseCouponMemberIds('9007199254740993，9223372036854775807\n 7')).toEqual([
    '9007199254740993',
    '9223372036854775807',
    '7',
  ]);
  for (const value of ['', '1,1', '9223372036854775808', '1.5', '0'])
    expect(() => parseCouponMemberIds(value)).toThrow();
  expect(() =>
    validateCouponIssueTargets(
      Array.from({ length: 20 }, (_, i) => String(i + 1)),
      6,
    ),
  ).toThrow();
  expect(() => validateCouponIssueTargets(['1'], 11)).toThrow();
  expect(() => validateCouponIssueTargets(['1'], 1.5)).toThrow();
  expect(COUPON_ISSUE_REQUEST_NO.test(newCouponIssueRequestNo())).toBe(true);
});

it('区分确认成功、明确拒绝与未确认，不从请求数量假定发券成功', () => {
  const response = decodeCouponIssueResult({
    ...request,
    outcomes: [
      {
        memberId: request.memberIds[0],
        couponIds: ['9223372036854775805', '9223372036854775806'],
        rejectionReason: null,
      },
      { memberId: request.memberIds[1], couponIds: [], rejectionReason: '超过累计限领上限' },
    ],
  });
  expect(couponIssueSummary(response)).toEqual({
    successfulMembers: 1,
    rejectedMembers: 1,
    issuedCoupons: 2,
    pendingMembers: 1,
  });
  expect(sameCouponIssueRequest(request, response)).toBe(true);
  expect(sameCouponIssueRequest(request, { ...response, quantity: 1 })).toBe(false);
  expect(
    sameCouponIssueRequest(request, { ...response, memberIds: [...response.memberIds].reverse() }),
  ).toBe(false);
});

it('拒绝服务端返回非本次会员、重复结果、发券张数异常或丢精度编号', () => {
  const item = { memberId: request.memberIds[0], couponIds: ['11', '12'], rejectionReason: null };
  for (const outcomes of [
    [{ ...item, memberId: '123' }],
    [{ ...item, couponIds: ['11'] }],
    [item, item],
    [{ ...item, rejectionReason: '明确拒绝' }],
    [{ ...item, couponIds: [9007199254740992, '12'] }],
  ])
    expect(() => decodeCouponIssueResult({ ...request, outcomes })).toThrow();
});
