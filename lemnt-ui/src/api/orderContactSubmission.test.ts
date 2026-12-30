import { describe, it, expect } from 'vitest';
import { reserveSubmission, releaseSubmission } from './repeatSubmit';
describe('收件快照查询与写入保护', () => {
  it.each(['', '/status-counts', '/summary'])(
    '重复只读精确路径 %s 可以立即刷新',
    async (suffix) => {
      const config = {
        method: 'POST',
        url: '/trade/admin/orders/contact-search' + suffix,
        data: { receiverName: '测试' },
      };
      expect(await reserveSubmission(config)).toBeUndefined();
      expect(await reserveSubmission(config)).toBeUndefined();
    },
  );
  it.each([
    ['PUT', '/trade/admin/orders/contact-search'],
    ['POST', '/trade/admin/orders/contact-search/x'],
    ['POST', '/trade/admin/orders/T1/shipment'],
  ])('相邻路径或写操作 %s %s 不能绕过保护', async (method, url) => {
    const config = { method, url, data: { requestNo: 'fixture' } };
    const ticket = await reserveSubmission(config);
    expect(ticket).toBeDefined();
    try {
      await expect(reserveSubmission(config)).rejects.toThrow('重复提交');
    } finally {
      releaseSubmission(ticket);
    }
  });
});
