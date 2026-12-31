import { request } from '@/api/request';
import { decodeArray, positiveId } from '../checkoutDecoders';

export const giftStates = {
  PENDING: '待处理',
  ISSUED: '已签发',
  REVIEW: '待核实',
  CANCELLED: '无需签发',
  REVOKED: '已撤回',
};
export const giftReasons: Record<string, string> = {
  HISTORICAL_VERIFY: '历史权益，需核对发放依据',
  HISTORICAL_RECALL: '历史原券，需核实后撤回',
  PARTIAL_REFUND: '部分退款，需核实权益',
  USED_OR_LOCKED: '券已使用或锁定，不强制撤回',
  TEMPLATE_UNAVAILABLE: '原模板已停用或不存在',
  TEMPLATE_EXPIRED: '原模板已到期',
  QUOTA_UNAVAILABLE: '原模板名额不足',
  TECHNICAL: '暂时性处理失败',
  FACT_MISMATCH: '原持券事实不一致',
  MANUAL_WAIVER: '人工核实无须签发',
};
export type GiftState = keyof typeof giftStates;
export type GiftDecision = 'KEEP' | 'WAIVE';
export interface GiftRow {
  id: string;
  orderNo: string;
  memberId: string;
  templateId: string;
  giftSequence: number;
  state: GiftState;
  reason: string | null;
  refundScope: 'NONE' | 'PARTIAL' | 'FULL';
  couponId: string | null;
  attempts: number;
  updateTime: string;
  decision: GiftDecision | null;
  decisionNote: string | null;
  decisionOperator: string | null;
}
const path = '/mall/admin/reward-gift-receipts';
function string(v: unknown): string {
  if (typeof v !== 'string') throw Error('赠券字段无效');
  return v;
}
function integer(v: unknown): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) throw Error('赠券数量无效');
  return v;
}
function state(v: unknown): GiftState {
  if (typeof v !== 'string' || !Object.prototype.hasOwnProperty.call(giftStates, v))
    throw Error('未知赠券处理状态');
  return v as GiftState;
}
export function decodeGiftRow(value: unknown): GiftRow {
  if (value === null || typeof value !== 'object') throw Error('赠券记录无效');
  const r = value as Record<string, unknown>;
  const s = state(r.state);
  if (r.refundScope !== 'NONE' && r.refundScope !== 'PARTIAL' && r.refundScope !== 'FULL')
    throw Error('未知退款范围');
  if (r.decision != null && r.decision !== 'KEEP' && r.decision !== 'WAIVE')
    throw Error('未知核实结论');
  const seq = integer(r.giftSequence);
  if (seq < 1 || seq > 100) throw Error('赠券序号无效');
  const couponId = r.couponId == null ? null : positiveId(r.couponId);
  if ((s === 'ISSUED' || s === 'REVOKED') && !couponId) throw Error('缺少真实持券编号');
  return {
    id: positiveId(r.id),
    orderNo: string(r.orderNo),
    memberId: positiveId(r.memberId),
    templateId: positiveId(r.templateId),
    giftSequence: seq,
    state: s,
    refundScope: r.refundScope,
    reason: r.reason == null ? null : string(r.reason),
    couponId,
    attempts: integer(r.attempts),
    updateTime: string(r.updateTime),
    decision: r.decision ?? null,
    decisionNote: r.decisionNote == null ? null : string(r.decisionNote),
    decisionOperator: r.decisionOperator == null ? null : positiveId(r.decisionOperator),
  };
}
export async function getGiftReceipts(
  pageNum: number,
  pageSize: number,
  orderNo?: string,
  status?: GiftState,
) {
  const r = await request<unknown>({
    url: path,
    params: { pageNum, pageSize, orderNo: orderNo?.trim() || undefined, state: status },
  });
  return { data: decodeArray(r.rows, decodeGiftRow), total: integer(r.total), success: true };
}
export async function retryGift(id: string, recall = false) {
  return state(
    (
      await request<unknown>({
        url: path + '/' + positiveId(id) + (recall ? '/recall' : '/retry'),
        method: 'POST',
      })
    ).data,
  );
}
export async function decideGift(id: string, choice: GiftDecision, note: string) {
  if (!note.trim() || note.trim().length > 240) throw Error('请输入核实依据（1至240字）');
  return state(
    (
      await request<unknown>({
        url: path + '/' + positiveId(id) + '/decision',
        method: 'POST',
        data: { choice, note: note.trim() },
      })
    ).data,
  );
}

export async function reconcileHistory(orderNo: string) {
  const no = orderNo.trim();
  if (!no || no.length > 40) throw Error('请输入原订单号（1至40字）');
  return integer(
    (await request<unknown>({ url: path + '/reconcile', method: 'POST', data: { orderNo: no } }))
      .data,
  );
}
