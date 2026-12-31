import { describe, it, expect, vi } from 'vitest';
import {
  decodeGiftRow,
  decideGift,
  retryGift,
  getGiftReceipts,
  reconcileHistory,
} from './giftReceipts';
import { request } from '@/api/request';
vi.mock('@/api/request', () => ({ request: vi.fn() }));
const row = {
  id: '9223372036854775807',
  orderNo: 'O-1',
  memberId: '9007199254740995',
  templateId: '22',
  giftSequence: 2,
  state: 'REVIEW',
  refundScope: 'PARTIAL',
  reason: 'PARTIAL_REFUND',
  attempts: 1,
  updateTime: '2026-12-31 01:01:00',
};
describe('真实赠券回执', () => {
  it('保留19位编号，欠发不推造持券', () =>
    expect(decodeGiftRow(row)).toMatchObject({
      id: row.id,
      memberId: row.memberId,
      couponId: null,
    }));
  it('识别非法序号/状态/伪签发', () => {
    for (const d of [
      { giftSequence: 0 },
      { state: 'DONE' },
      { state: 'ISSUED' },
      { state: 'REVOKED' },
      { refundScope: 'UNKNOWN' },
      { decision: 'UNSAFE' },
    ])
      expect(() => decodeGiftRow({ ...row, ...d })).toThrow();
  });
  it('历史核对只发送原订单号，不接受前端指定数量/会员/券', async () => {
    await expect(reconcileHistory('  ')).rejects.toThrow();
    vi.mocked(request).mockResolvedValueOnce({ code: 200, data: 2 });
    expect(await reconcileHistory(' HIST-1  ')).toBe(2);
    expect(request).toHaveBeenLastCalledWith({
      url: '/mall/admin/reward-gift-receipts/reconcile',
      method: 'POST',
      data: { orderNo: 'HIST-1' },
    });
  });
  it('分页保留原订单/筛选，真实总数', async () => {
    vi.mocked(request).mockResolvedValueOnce({
      code: 200,
      data: null,
      rows: [row],
      total: 1,
    } as never);
    expect((await getGiftReceipts(1, 20, ' O-1 ', 'REVIEW')).total).toBe(1);
    expect(request).toHaveBeenLastCalledWith({
      url: '/mall/admin/reward-gift-receipts',
      params: { pageNum: 1, pageSize: 20, orderNo: 'O-1', state: 'REVIEW' },
    });
  });
  it('人工复核提交理由，重试不声称已发', async () => {
    await expect(decideGift(row.id, 'KEEP', '  ')).rejects.toThrow();
    vi.mocked(request).mockResolvedValueOnce({ code: 200, data: 'REVIEW' });
    expect(await retryGift(row.id)).toBe('REVIEW');
    vi.mocked(request).mockResolvedValueOnce({ code: 200, data: 'CANCELLED' });
    expect(await decideGift(row.id, 'WAIVE', ' 核实门槛 ')).toBe('CANCELLED');
    expect(request).toHaveBeenLastCalledWith({
      url: '/mall/admin/reward-gift-receipts/' + row.id + '/decision',
      method: 'POST',
      data: { choice: 'WAIVE', note: '核实门槛' },
    });
  });
});
