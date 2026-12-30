import { request } from '@/api/request';

export interface ChannelField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'url' | 'number';
  required: boolean;
  sensitive: boolean;
  placeholder?: string;
  minLength?: number;
  maxLength?: number;
}
export interface ChannelDefinition {
  code: string;
  name: string;
  defaultIcon: string;
  selectable: boolean;
  fields: ChannelField[];
}

export interface PayChannelConfig {
  iconUrl: string | null;
  customFields: ChannelField[];
  id: string;
  alias: string | null;
  orderNotifyUrl: string | null;
  refundNotifyUrl: string | null;
  parameters: Record<string, string>;
  code: string;
  status: 0 | 1;
  feeRate: string | null;
  remark: string | null;
  configConfigured: boolean;
  createTime: string | null;
}
export interface PayChannelFilter {
  code?: string;
  status?: 0 | 1;
  pageNum: number;
  pageSize: number;
}
export interface PayChannelValues {
  iconUrl?: string | null;
  customFields?: ChannelField[];
  code?: string;
  status: number;
  feeRate?: string | number | null;
  remark?: string | null;
  alias?: string | null;
  orderNotifyUrl?: string | null;
  refundNotifyUrl?: string | null;
  parameters?: Record<string, string>;
}

function record(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('支付配置响应不合法');
  return v as Record<string, unknown>;
}
function text(v: unknown): string {
  if (typeof v !== 'string') throw Error('支付配置文本不合法');
  return v;
}
function optional(v: unknown): string | null {
  return v == null ? null : text(v);
}
function idOf(v: unknown): string {
  const value = typeof v === 'number' && Number.isSafeInteger(v) ? String(v) : v;
  if (
    typeof value !== 'string' ||
    !/^[1-9]\d{0,18}$/.test(value) ||
    BigInt(value) > 9223372036854775807n
  )
    throw Error('编号不合法或已丢失精度');
  return value;
}
function statusOf(v: unknown): 0 | 1 {
  if (v !== 0 && v !== 1) throw Error('状态不合法');
  return v;
}
function money(v: unknown): string | null {
  if (v == null) return null;
  const value = text(v);
  if (!/^\d+\.\d{2}$/.test(value)) throw Error('费率必须为精确两位小数字符串');
  return value;
}
function time(v: unknown): string | null {
  return v == null ? null : text(v);
}
function array(v: unknown): unknown[] {
  if (!Array.isArray(v)) throw Error('支付配置列表不合法');
  return v;
}
function total(v: unknown): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) throw Error('分页总数不合法');
  return v;
}
function fields(raw: unknown): ChannelField[] {
  return array(raw).map((item) => {
    const v = record(item);
    if (
      typeof v.sensitive !== 'boolean' ||
      typeof v.required !== 'boolean' ||
      !['text', 'textarea', 'number', 'url'].includes(text(v.type))
    )
      throw Error('参数定义无效');
    return {
      key: text(v.key),
      label: text(v.label),
      type: v.type as ChannelField['type'],
      sensitive: v.sensitive,
      required: v.required,
      placeholder: optional(v.placeholder) ?? undefined,
      minLength: typeof v.minLength === 'number' ? v.minLength : undefined,
      maxLength: typeof v.maxLength === 'number' ? v.maxLength : undefined,
    };
  });
}

/** 表单、详情和保存共用服务端下发的定义。 */
export async function getChannels(): Promise<ChannelDefinition[]> {
  return array((await request<unknown>({ url: '/trade/admin/payment-channels' })).data).map(
    (item) => {
      const v = record(item);
      return {
        code: text(v.code),
        name: text(v.name),
        defaultIcon: text(v.defaultIcon),
        selectable: v.selectable === true,
        fields: fields(v.fields),
      };
    },
  );
}
export const definitionsQuery = { queryKey: ['trade-payment', 'channels'], queryFn: getChannels };

function payChannel(raw: unknown, definitions: ChannelDefinition[]): PayChannelConfig {
  const v = record(raw);
  const customFields = fields(v.customFields ?? []);
  const parameters = record(v.parameters ?? {});
  const allowed = [...(definitions.find((d) => d.code === v.code)?.fields ?? []), ...customFields];
  if (typeof v.configConfigured !== 'boolean') throw Error('渠道配置状态不合法');
  return {
    id: idOf(v.id),
    iconUrl: optional(v.iconUrl),
    customFields,
    alias: optional(v.alias),
    orderNotifyUrl: optional(v.orderNotifyUrl),
    refundNotifyUrl: optional(v.refundNotifyUrl),
    parameters: Object.fromEntries(
      allowed
        .filter((f) => parameters[f.key] != null)
        .map((f) => [f.key, f.sensitive ? '********' : text(parameters[f.key])]),
    ),
    code: text(v.code),
    status: statusOf(v.status),
    feeRate: money(v.feeRate),
    remark: optional(v.remark),
    configConfigured: v.configConfigured,
    createTime: time(v.createTime),
  };
}
function textOrNull(v: string | null | undefined, max: number, field: string): string | null {
  const value = (v ?? '').trim();
  if (!value) return null;
  if (value.length > max) throw Error(`${field}不超过${max}字`);
  return value;
}
async function confirmed(config: Parameters<typeof request>[0]) {
  const r = await request<unknown>(config);
  if (r.data !== true) throw Error('操作未确认');
  return true;
}

function payChannelPayload(v: PayChannelValues, create: boolean, definitions: ChannelDefinition[]) {
  const fee = v.feeRate == null || v.feeRate === '' ? null : Number(v.feeRate);
  if (fee != null && (!Number.isFinite(fee) || fee < 0 || fee > 100))
    throw Error('渠道费率须在0至100之间');
  const definition = definitions.find((d) => d.code === v.code);
  if (!definition || (create && !definition.selectable)) throw Error('支付渠道不可用');
  const customFields = v.customFields ?? [];
  const patch = Object.fromEntries(
    [...definition.fields, ...customFields].flatMap(({ key: k, sensitive }) => {
      const val = v.parameters?.[k]?.trim();
      return val == null || (sensitive && (!val || val === '********')) ? [] : [[k, val]];
    }),
  );
  const body: Record<string, unknown> = {
    status: v.status,
    iconUrl: textOrNull(
      v.iconUrl,
      v.iconUrl?.startsWith('data:image/png;base64,') ? 24576 : 500,
      '渠道图标',
    ),
    customFields,
    feeRate: fee == null ? null : fee.toFixed(2),
    remark: textOrNull(v.remark, 255, '备注'),
    alias: textOrNull(v.alias, 64, '渠道别名'),
    orderNotifyUrl: textOrNull(v.orderNotifyUrl, 255, '支付业务通知地址'),
    refundNotifyUrl: textOrNull(v.refundNotifyUrl, 255, '退款业务通知地址'),
    config: Object.keys(patch).length ? JSON.stringify(patch) : null,
  };
  if (create) {
    body.code = (v.code ?? '').trim();
    if (!body.code) throw Error('请选择渠道编码');
  }
  return body;
}

export async function getPayChannels(q: PayChannelFilter, definitions: ChannelDefinition[]) {
  const r = await request<unknown>({
    url: '/trade/admin/pay-channels',
    params: {
      code: q.code?.trim() || undefined,
      status: q.status ?? undefined,
      pageNum: q.pageNum,
      pageSize: q.pageSize,
    },
  });
  return {
    records: array(r.rows).map((row) => payChannel(row, definitions)),
    total: total(r.total),
  };
}
export async function getPayChannel(key: string, definitions: ChannelDefinition[]) {
  return payChannel(
    (await request<unknown>({ url: '/trade/admin/pay-channels/' + idOf(key) })).data,
    definitions,
  );
}
export async function savePayChannel(
  key: string | null,
  v: PayChannelValues,
  definitions: ChannelDefinition[],
) {
  if (key)
    return confirmed({
      url: '/trade/admin/pay-channels/' + idOf(key),
      method: 'PUT',
      data: payChannelPayload(v, false, definitions),
    });
  return idOf(
    (
      await request<unknown>({
        url: '/trade/admin/pay-channels',
        method: 'POST',
        data: payChannelPayload(v, true, definitions),
      })
    ).data,
  );
}
export function deletePayChannel(key: string) {
  return confirmed({ url: '/trade/admin/pay-channels/' + idOf(key), method: 'DELETE' });
}
