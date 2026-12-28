import { request } from '@/api/request';

export interface BrokerageUser {
  id: string;
  bindUserId: string | null;
  bindNickname: string | null;
  bindAvatar: string | null;
  brokerageEnabled: boolean;
  brokeragePrice: string;
  frozenPrice: string;
  recoveryPrice: string;
  firstLevelCount: number;
  secondLevelCount: number;
  nickname: string | null;
  avatar: string | null;
  bindUserTime: string | null;
  brokerageTime: string | null;
}
export interface BrokerageRecord {
  id: string;
  userId: string;
  bizId: string;
  bizType: number;
  title: string;
  description: string | null;
  price: string;
  totalPrice: string;
  status: number;
  frozenDays: number | null;
  unfreezeTime: string | null;
  sourceUserLevel: number | null;
  sourceUserId: string | null;
  createTime: string | null;
}
export interface BrokerageWithdraw {
  requestNo?: string | null;
  id: string;
  userId: string;
  price: string;
  feePrice: string;
  totalPrice: string;
  type: number;
  userName: string;
  userAccount: string;
  qrCodeUrl: string | null;
  bankName: string | null;
  bankAddress: string | null;
  status: number;
  auditReason: string | null;
  auditTime: string | null;
  createTime: string | null;
}
function object(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('分销响应格式不合法');
  return v as Record<string, unknown>;
}
function id(v: unknown, field = '编号'): string {
  const value = typeof v === 'number' && Number.isSafeInteger(v) ? String(v) : v;
  if (
    typeof value !== 'string' ||
    !/^[1-9]\d{0,18}$/.test(value) ||
    BigInt(value) > 9223372036854775807n
  )
    throw Error(`${field}不合法或已丢失精度`);
  return value;
}
/** 退款和提现扣减是带符号的流水金额，余额仍按非负金额校验。 */
function money(v: unknown, signed = false): string {
  const value = v;
  const pattern = signed ? /^-?\d{1,17}\.\d{2}$/ : /^\d{1,17}\.\d{2}$/;
  if (typeof value !== 'string' || !pattern.test(value)) throw Error('佣金金额不合法');
  return value;
}
function text(v: unknown, field: string): string {
  if (typeof v !== 'string') throw Error(`${field}不合法`);
  return v;
}
function optional(v: unknown, field: string): string | null {
  return v == null ? null : text(v, field);
}
function optionalInteger(v: unknown, field: string): number | null {
  if (v == null) return null;
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) throw Error(`${field}不合法`);
  return v;
}
function confirmed(v: unknown) {
  if (v !== true) throw Error('操作未确认成功，请刷新核验');
}
function user(raw: unknown): BrokerageUser {
  const v = object(raw);
  if (
    typeof v.brokerageEnabled !== 'boolean' ||
    !Number.isSafeInteger(v.firstLevelCount) ||
    !Number.isSafeInteger(v.secondLevelCount) ||
    (v.firstLevelCount as number) < 0 ||
    (v.secondLevelCount as number) < 0
  )
    throw Error('分销用户不合法');
  return {
    id: id(v.id, '会员编号'),
    bindUserId: v.bindUserId == null ? null : id(v.bindUserId, '推广员编号'),
    bindNickname: optional(v.bindNickname, '推广员昵称'),
    bindAvatar: optional(v.bindAvatar, '推广员头像'),
    brokerageEnabled: v.brokerageEnabled,
    brokeragePrice: money(v.brokeragePrice),
    frozenPrice: money(v.frozenPrice),
    recoveryPrice: money(v.recoveryPrice),
    firstLevelCount: v.firstLevelCount as number,
    secondLevelCount: v.secondLevelCount as number,
    nickname: optional(v.nickname, '会员昵称'),
    avatar: optional(v.avatar, '会员头像'),
    bindUserTime: optional(v.bindUserTime, '绑定时间'),
    brokerageTime: optional(v.brokerageTime, '开通时间'),
  };
}
function record(raw: unknown): BrokerageRecord {
  const v = object(raw);
  if (!Number.isInteger(v.bizType) || !Number.isInteger(v.status)) throw Error('佣金记录不合法');
  return {
    id: id(v.id),
    userId: id(v.userId, '会员编号'),
    bizId: text(v.bizId, '业务编号'),
    bizType: v.bizType as number,
    title: text(v.title, '标题'),
    description: optional(v.description, '说明'),
    price: money(v.price, true),
    totalPrice: money(v.totalPrice),
    status: v.status as number,
    frozenDays: optionalInteger(v.frozenDays, '冻结天数'),
    unfreezeTime: optional(v.unfreezeTime, '解冻时间'),
    sourceUserLevel: optionalInteger(v.sourceUserLevel, '来源层级'),
    sourceUserId: v.sourceUserId == null ? null : id(v.sourceUserId, '来源会员编号'),
    createTime: optional(v.createTime, '创建时间'),
  };
}
function withdraw(raw: unknown): BrokerageWithdraw {
  const v = object(raw);
  if (!Number.isInteger(v.type) || !Number.isInteger(v.status)) throw Error('提现单不合法');
  return {
    id: id(v.id),
    requestNo: optional(v.requestNo, '提现请求号'),
    userId: id(v.userId, '会员编号'),
    price: money(v.price),
    feePrice: money(v.feePrice),
    totalPrice: money(v.totalPrice),
    type: v.type as number,
    userName: text(v.userName, '收款人'),
    userAccount: text(v.userAccount, '收款账号'),
    qrCodeUrl: optional(v.qrCodeUrl, '收款码'),
    bankName: optional(v.bankName, '银行名称'),
    bankAddress: optional(v.bankAddress, '开户地址'),
    status: v.status as number,
    auditReason: optional(v.auditReason, '审核说明'),
    auditTime: optional(v.auditTime, '审核时间'),
    createTime: optional(v.createTime, '创建时间'),
  };
}
function pageResult<T>(r: { total?: unknown; rows?: unknown }, decoder: (v: unknown) => T) {
  if (typeof r.total !== 'number' || !Number.isSafeInteger(r.total) || r.total < 0)
    throw Error('分销总数不合法');
  if (!Array.isArray(r.rows)) throw Error('分销列表不合法');
  return { records: (r.rows as unknown[]).map(decoder), total: r.total };
}
export async function getUsers(params: {
  userId?: string;
  bindUserId?: string;
  brokerageEnabled?: boolean;
  pageNum: number;
  pageSize: number;
}) {
  return pageResult(
    await request<unknown>({
      url: '/trade/admin/brokerage/users',
      params: {
        ...params,
        ...(params.userId ? { userId: id(params.userId.trim(), '会员编号') } : {}),
        ...(params.bindUserId ? { bindUserId: id(params.bindUserId.trim(), '推广员编号') } : {}),
      },
    }),
    user,
  );
}
export async function setEnabled(memberId: string, enabled: boolean) {
  if (typeof enabled !== 'boolean') throw Error('分销资格不合法');
  confirmed(
    (
      await request<unknown>({
        url: `/trade/admin/brokerage/users/${id(memberId)}/enabled`,
        method: 'PUT',
        data: { enabled },
      })
    ).data,
  );
}
export async function updateBind(memberId: string, bindUserId: string | null) {
  const member = id(memberId);
  const bind =
    bindUserId == null || !bindUserId.trim() ? null : id(bindUserId.trim(), '推广员编号');
  if (bind === member) throw Error('不能绑定自己为推广员');
  confirmed(
    (
      await request<unknown>({
        url: `/trade/admin/brokerage/users/${member}/bind`,
        method: 'PUT',
        data: { bindUserId: bind },
      })
    ).data,
  );
}
export async function getRecords(params: {
  userId?: string;
  bizType?: number;
  status?: number;
  pageNum: number;
  pageSize: number;
}) {
  return pageResult(
    await request<unknown>({
      url: '/trade/admin/brokerage/records',
      params: {
        ...params,
        ...(params.userId ? { userId: id(params.userId.trim(), '会员编号') } : {}),
      },
    }),
    record,
  );
}
export async function getWithdraws(params: {
  userId?: string;
  status?: number;
  pageNum: number;
  pageSize: number;
}) {
  return pageResult(
    await request<unknown>({
      url: '/trade/admin/brokerage/withdraws',
      params: {
        ...params,
        ...(params.userId ? { userId: id(params.userId.trim(), '会员编号') } : {}),
      },
    }),
    withdraw,
  );
}
export async function auditWithdraw(withdrawId: string, approved: boolean, reason?: string) {
  if (typeof approved !== 'boolean') throw Error('审核结果不合法');
  const remark = reason?.trim() || null;
  if (remark && remark.length > 255) throw Error('审核说明不能超过255字');
  confirmed(
    (
      await request<unknown>({
        url: `/trade/admin/brokerage/withdraws/${id(withdrawId)}/audit`,
        method: 'POST',
        data: { approved, reason: remark },
      })
    ).data,
  );
}
export async function unfreeze() {
  const r = await request<unknown>({
    url: '/trade/admin/brokerage/unfreeze',
    method: 'POST',
    params: { limit: 100 },
  });
  if (typeof r.data !== 'number' || !Number.isSafeInteger(r.data) || r.data < 0 || r.data > 100)
    throw Error('解冻结果不合法');
  return r.data;
}
