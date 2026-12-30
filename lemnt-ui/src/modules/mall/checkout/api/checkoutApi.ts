import { request } from '@/api/request';
import {
  decodeArray,
  decodeCoupon,
  decodeCouponManagementRecord,
  decodeTemplate,
  decodeBoolean,
  positiveId,
} from '../checkoutDecoders';
import { decodeCouponIssuePreview, decodeCouponIssueResult } from '../couponBatchIssueDecoders';
import {
  COUPON_ISSUE_REQUEST_NO,
  sameCouponIssueRequest,
  validateCouponIssueTargets,
} from '../couponBatchIssue';
import type { CouponBatchIssueRequest, CouponTemplateCreateRequest } from '../types';

export async function getCouponTemplates() {
  return decodeArray(
    (await request<unknown>({ url: '/mall/admin/coupon-templates' })).data,
    decodeTemplate,
  );
}
export interface CouponTemplateFilter {
  templateId?: string;
  keyword?: string;
  kind?: 'FIXED' | 'PERCENT';
  takeType?: 'USER' | 'ADMIN' | 'REGISTER';
  enabled?: boolean;
  giftEligible?: boolean;
  pageNum: number;
  pageSize: number;
}
export async function getCouponTemplatePage(params: CouponTemplateFilter) {
  const response = await request<unknown>({
    url: '/mall/admin/coupon-templates',
    params: {
      ...params,
      keyword: params.keyword?.trim() || undefined,
      templateId: params.templateId ? positiveId(params.templateId) : undefined,
    },
  });
  if (
    typeof response.total !== 'number' ||
    !Number.isSafeInteger(response.total) ||
    response.total < 0
  )
    throw Error('模板分页总数不合法，请确认营销服务已升级');
  const records = decodeArray(response.rows, decodeTemplate);
  if (
    params.templateId &&
    (response.total > 1 || records.some((row) => row.id !== params.templateId))
  )
    throw Error('模板编号与查询不一致');
  return { records, total: response.total };
}
export async function createCouponTemplate(data: CouponTemplateCreateRequest) {
  return decodeTemplate(
    (await request<unknown>({ url: '/mall/admin/coupon-templates', method: 'POST', data })).data,
  );
}
export async function enableCouponTemplate(id: string, enabled: boolean) {
  return decodeBoolean(
    (
      await request<unknown>({
        url: `/mall/admin/coupon-templates/${id}/enabled`,
        method: 'PUT',
        data: { enabled },
      })
    ).data,
  );
}
export async function getMemberCoupons(memberId: string) {
  return decodeArray(
    (await request<unknown>({ url: `/mall/admin/members/${memberId}/coupons` })).data,
    decodeCoupon,
  );
}
export async function issueCoupon(memberId: string, templateId: string) {
  return decodeCoupon(
    (
      await request<unknown>({
        url: `/mall/admin/members/${memberId}/coupons/${templateId}`,
        method: 'POST',
      })
    ).data,
  );
}

export async function getPublicCouponTemplates() {
  return decodeArray(
    (await request<unknown>({ url: '/mall/admin/coupon-templates/public-claim' })).data,
    positiveId,
  );
}
export async function setCouponPublicClaim(id: string, enabled: boolean) {
  const result = decodeBoolean(
    (
      await request<unknown>({
        url: `/mall/admin/coupon-templates/${positiveId(id)}/public-claim`,
        method: 'PUT',
        data: { enabled },
      })
    ).data,
  );
  if (!result) throw new Error('公开领取设置未确认成功');
  return result;
}

/** 修改仅影响后续发券。 */
export async function updateCouponTemplate(id: string, data: CouponTemplateCreateRequest) {
  return decodeBoolean(
    (
      await request<unknown>({
        url: `/mall/admin/coupon-templates/${positiveId(id)}`,
        method: 'PUT',
        data,
      })
    ).data,
  );
}
/** 删除模板保留已发券权益。 */
export async function deleteCouponTemplate(id: string) {
  return decodeBoolean(
    (
      await request<unknown>({
        url: `/mall/admin/coupon-templates/${positiveId(id)}`,
        method: 'DELETE',
      })
    ).data,
  );
}

/** 会员持券分页，使用统一 rows/total。 */
export async function getCouponRecords(params: {
  memberId?: string;
  templateId?: string;
  couponName?: string;
  issuedFrom?: string;
  issuedThrough?: string;
  status?: string;
  pageNum: number;
  pageSize: number;
}) {
  const response = await request<unknown>({ url: '/mall/admin/coupons', params });
  if (
    typeof response.total !== 'number' ||
    !Number.isSafeInteger(response.total) ||
    response.total < 0
  )
    throw new Error('持券分页总数不合法');
  return {
    data: decodeArray(response.rows, decodeCouponManagementRecord),
    total: response.total,
    success: true,
  };
}
/** 撤回未使用或已过期券。 */
export async function revokeCoupon(memberId: string, couponId: string) {
  return decodeBoolean(
    (
      await request<unknown>({
        url: `/mall/admin/members/${positiveId(memberId)}/coupons/${positiveId(couponId)}`,
        method: 'DELETE',
      })
    ).data,
  );
}

/** 实时读取将要发放的规则，不占用名额。 */
export async function getCouponIssuePreview(templateId: string) {
  const preview = decodeCouponIssuePreview(
    (
      await request<unknown>({
        url: '/mall/admin/coupon-issuances/preview/' + positiveId(templateId),
      })
    ).data,
  );
  if (preview.template.id !== templateId) throw new Error('发券模板编号不匹配');
  return preview;
}

/** 同次确认始终使用原请求编号和相同参数；服务器持久化逐会员结果。 */
export async function issueCouponBatch(data: CouponBatchIssueRequest) {
  validateCouponIssueTargets(data.memberIds, data.quantity);
  const batch = decodeCouponIssueResult(
    (await request<unknown>({ url: '/mall/admin/coupon-issuances', method: 'POST', data })).data,
  );
  if (!sameCouponIssueRequest(data, batch)) throw new Error('发券响应与原批次不符');
  return batch;
}

export async function getCouponIssueResult(requestNo: string) {
  if (!COUPON_ISSUE_REQUEST_NO.test(requestNo)) throw new Error('请输入完整发券请求编号');
  const batch = decodeCouponIssueResult(
    (
      await request<unknown>({
        url: '/mall/admin/coupon-issuances/' + encodeURIComponent(requestNo),
      })
    ).data,
  );
  if (batch.requestNo !== requestNo) throw new Error('查询结果与请求编号不符');
  return batch;
}
