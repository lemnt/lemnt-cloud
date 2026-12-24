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
    /^(?:(?:实际净|累计|可用|冻结|申请时总|已|待|实收|支付|退款|商品|赠送|使用|奖励|变更后|应到账|应付|最低|最高|起始|当前|成本|拼团|秒杀|销售|到账|首|续|补差)*)(?:金额|售价|价格|价|库存|销量|数量|积分|经验|余额|佣金|手续费|销售额|人数|件数|笔数|次数|排序|浏览次数|点击量)(?:（元）|\(元\)|（%）|\(%\))?$/.test(
      title,
    )
  );
}
