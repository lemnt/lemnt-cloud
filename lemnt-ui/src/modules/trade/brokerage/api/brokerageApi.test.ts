import { beforeEach, expect, it, vi } from 'vitest';
import * as api from './brokerageApi';

const { mockedRequest } = vi.hoisted(() => ({ mockedRequest: vi.fn() }));
vi.mock('@/api/request', () => ({ request: mockedRequest }));
beforeEach(() => mockedRequest.mockReset());

const user = {
  id: '1',
  bindUserId: '2',
  bindNickname: '推广员',
  bindAvatar: null,
  brokerageEnabled: true,
  brokeragePrice: '10.00',
  frozenPrice: '5.00',
  recoveryPrice: '0.00',
  firstLevelCount: 1,
  secondLevelCount: 2,
};
const record = {
  id: '3',
  userId: '1',
  bizId: 'TR1',
  bizType: 1,
  title: '获得推广佣金',
  description: null,
  price: '10.00',
  totalPrice: '15.00',
  status: 0,
  frozenDays: 3,
  unfreezeTime: '2026-11-04 00:00:00',
  sourceUserLevel: 1,
  createTime: '2026-11-01 00:00:00',
};
const withdraw = {
  id: '4',
  userId: '1',
  price: '4.00',
  feePrice: '0.20',
  totalPrice: '10.00',
  type: 1,
  userName: '本人钱包',
  userAccount: '1',
  qrCodeUrl: null,
  bankName: null,
  bankAddress: null,
  status: 0,
  auditReason: null,
  auditTime: null,
  createTime: '2026-11-01 00:00:00',
};

it('待追缴佣金与可用余额分别返回', async () => {
  mockedRequest.mockResolvedValue({
    rows: [{ ...user, brokeragePrice: '0.00', recoveryPrice: '2.00' }],
    total: 1,
  });
  const result = await api.getUsers({ pageNum: 1, pageSize: 20 });
  expect(result.records[0]).toMatchObject({ brokeragePrice: '0.00', recoveryPrice: '2.00' });
});

it('分销用户、佣金与提现走管理端路径并严格解码', async () => {
  mockedRequest.mockResolvedValue({ rows: [user], total: 1 });
  expect((await api.getUsers({ pageNum: 1, pageSize: 20 })).records[0].brokeragePrice).toBe(
    '10.00',
  );
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/brokerage/users',
    params: { pageNum: 1, pageSize: 20 },
  });
  mockedRequest.mockResolvedValue({ rows: [record], total: 1 });
  expect((await api.getRecords({ pageNum: 1, pageSize: 20 })).records[0].bizType).toBe(1);
  mockedRequest.mockResolvedValue({
    rows: [{ ...record, bizType: 4, price: '-3.25', totalPrice: '6.75' }],
    total: 1,
  });
  const refund = (await api.getRecords({ pageNum: 1, pageSize: 20, bizType: 4 })).records[0];
  expect(refund.price).toBe('-3.25');
  expect(refund.totalPrice).toBe('6.75');
  mockedRequest.mockResolvedValue({ rows: [withdraw], total: 1 });
  expect((await api.getWithdraws({ pageNum: 1, pageSize: 20 })).records[0].status).toBe(0);
});

it('分销操作参数受控', async () => {
  mockedRequest.mockResolvedValue({ data: true });
  await api.setEnabled('1', true);
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/brokerage/users/1/enabled',
    method: 'PUT',
    data: { enabled: true },
  });
  await api.updateBind('1', ' 2 ');
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/brokerage/users/1/bind',
    method: 'PUT',
    data: { bindUserId: '2' },
  });
  await api.auditWithdraw('4', false, '驳回');
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/brokerage/withdraws/4/audit',
    method: 'POST',
    data: { approved: false, reason: '驳回' },
  });
  mockedRequest.mockResolvedValue({ rows: [{ ...user, brokeragePrice: 'abc' }], total: 1 });
  await expect(api.getUsers({ pageNum: 1, pageSize: 20 })).rejects.toThrow('金额');
  mockedRequest.mockResolvedValue({ data: 1 });
  expect(await api.unfreeze()).toBe(1);
  mockedRequest.mockResolvedValue({ data: 'x' });
  await expect(api.unfreeze()).rejects.toThrow('解冻');
});

it('筛选保留显式false和0、长编号，禁止浮点金额与未确认成功', async () => {
  mockedRequest.mockResolvedValue({ rows: [user], total: 1 });
  await api.getUsers({
    userId: '9007199254740993',
    brokerageEnabled: false,
    pageNum: 1,
    pageSize: 20,
  });
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/brokerage/users',
    params: { userId: '9007199254740993', brokerageEnabled: false, pageNum: 1, pageSize: 20 },
  });
  mockedRequest.mockResolvedValue({ rows: [record], total: 1 });
  await api.getRecords({ status: 0, pageNum: 1, pageSize: 20 });
  expect(mockedRequest).toHaveBeenLastCalledWith({
    url: '/trade/admin/brokerage/records',
    params: { status: 0, pageNum: 1, pageSize: 20 },
  });
  mockedRequest.mockResolvedValue({ rows: [{ ...user, brokeragePrice: 10 }], total: 1 });
  await expect(api.getUsers({ pageNum: 1, pageSize: 20 })).rejects.toThrow('金额');
  mockedRequest.mockResolvedValue({ data: false });
  await expect(api.setEnabled('1', true)).rejects.toThrow('未确认');
  await expect(api.updateBind('1', '1')).rejects.toThrow('自己');
  await expect(api.auditWithdraw('4', true)).rejects.toThrow('未确认');
});
