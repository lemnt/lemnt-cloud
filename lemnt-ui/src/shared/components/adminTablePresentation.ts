export type TableStateTone = 'success' | 'warning' | 'error' | 'processing' | 'default';

/** 仅根据该列已有枚举映射显示状态；未知值由原表格 renderer 处理。 */
export function resolveTableState(
  value: unknown,
  enumValues: unknown,
): { label: string; tone: TableStateTone } | undefined {
  if (
    (typeof value !== 'string' && typeof value !== 'number') ||
    !enumValues ||
    typeof enumValues !== 'object'
  )
    return;
  const entry = (enumValues as Record<string, unknown>)[String(value)];
  const label =
    typeof entry === 'string'
      ? entry
      : entry && typeof entry === 'object'
        ? (entry as { text?: unknown }).text
        : undefined;
  if (typeof label !== 'string') return;
  const explicit =
    typeof entry === 'object' && entry
      ? (entry as { status?: string }).status?.toLowerCase()
      : undefined;
  let tone: TableStateTone = 'default';
  if (/失败|拒收|异常|错误|驳回/.test(label)) tone = 'error';
  else if (/停用|禁用|关闭|取消|过期|未上架|回收/.test(label)) tone = 'default';
  else if (/等待|待处理|待支付|待发货|待审核|待退款|待对账|未开始|待核销/.test(label))
    tone = 'warning';
  else if (/处理中|进行中|已寄回|已发货/.test(label)) tone = 'processing';
  else if (/成功|正常|开启|启用|已完成|已收款|已退款|已上架|已支付/.test(label)) tone = 'success';
  else if (explicit && ['success', 'warning', 'error', 'processing', 'default'].includes(explicit))
    tone = explicit as TableStateTone;
  return { label, tone };
}

/** 数值型业务度量右对齐，文本、编号、日期、比率枚举保持原布局。 */
export function isNumericMeasure(title: unknown): boolean {
  return (
    typeof title === 'string' &&
    /^(?:(?:实际净|累计|可用|冻结|申请时总|已|待|实收|支付|退款|商品|赠送|使用|奖励|变更后|应到账|应付|最低|最高|起始|当前|成本|拼团|秒杀|销售|到账|首|续|补差|活动|底|售出|成团|参与|一级推广|二级推广|成功)*)(?:金额|售价|价格|价|库存|销量|数量|积分|经验|余额|佣金|手续费|销售额|人数|件数|笔数|次数|排序|浏览次数|浏览量|点击量|订单数|层级|费率|支付比例|等级序号|经验门槛|净消费|充值)(?:（元）|\(元\)|（%）|\(%\))?$/.test(
      title,
    )
  );
}

export type AdminColumnKind =
  'action' | 'entity' | 'identifier' | 'metric' | 'status' | 'time' | 'long' | 'normal';

/** 按业务语义分配列宽，而不是按每页数据最长值把整张表撑大。 */
export function adminColumnKind(title: unknown, isAction = false): AdminColumnKind {
  if (isAction) return 'action';
  if (typeof title !== 'string') return 'normal';
  if (
    /(?:名称|信息|标题|模板|商品快照|会员昵称快照)$/.test(title) ||
    /^(商品|推广员|会员|文章|快递公司|规格值)$/.test(title)
  )
    return 'entity';
  if (
    /(?:编号|单号|订单号|运单号|交易号|ID|IP|编码|键名|权限标识|组件注册键|用户账号)$/.test(title)
  )
    return 'identifier';
  if (isNumericMeasure(title)) return 'metric';
  if (/(?:状态|类型|可见|配置|资格|计费方式)$/.test(title)) return 'status';
  if (/(?:时间|日期|有效期|营业时间)$/.test(title)) return 'time';
  if (/(?:备注|描述|内容|规则|链接|地址|原因|说明|消息|完整路径|响应|键值)$/.test(title))
    return 'long';
  return 'normal';
}

const columnWidths: Record<AdminColumnKind, number> = {
  action: 180,
  entity: 224,
  identifier: 164,
  metric: 96,
  status: 112,
  time: 172,
  long: 220,
  normal: 128,
};

/** 业务显式尺寸仍可加宽；操作列已有折叠，不再保留 300px 以上的空白。 */
export function adminColumnWidth(
  kind: AdminColumnKind,
  title: unknown,
  width?: number | string,
): number | string {
  const base =
    kind === 'time' && (title === '活动时间' || title === '有效期' || title === '营业时间')
      ? 252
      : kind === 'metric' &&
          typeof title === 'string' &&
          /金额|余额|佣金|售价|价格|销售额|价（元）/.test(title)
        ? 120
        : columnWidths[kind];
  if (kind === 'action')
    return typeof width === 'number' ? Math.min(196, Math.max(100, width)) : base;
  if (typeof width === 'string') return width;
  return Math.max(base, width ?? 0);
}

/** 仅格式化明确标注为元的值与本地日期时间；不推测单位或时区，不舍入。 */
export function formatWorkspaceCell(title: unknown, value: unknown): string | undefined {
  if (typeof title !== 'string') return undefined;
  const yuan = /(?:（元）|\(元\))$/.test(title);
  const time = /时间$/.test(title);
  if (!yuan && !time) return undefined;
  if (value == null || value === '') return '—';
  if (yuan) {
    const raw =
      typeof value === 'string'
        ? value
        : typeof value === 'number' && Number.isFinite(value)
          ? String(value)
          : '';
    if (!/^-?\d+(?:\.\d+)?$/.test(raw)) return undefined;
    const [integer, fraction = ''] = raw.split('.');
    return integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + fraction.padEnd(2, '0');
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value)) {
    return value.replace('T', ' ');
  }
  return undefined;
}
