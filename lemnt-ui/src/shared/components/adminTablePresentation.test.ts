import { expect, it } from 'vitest';
import { isNumericMeasure, resolveTableState, formatWorkspaceCell } from './adminTablePresentation';
it('采用源枚举标签，准确区分停用、待处理、成功、失败，未知状态不伪造', () => {
  expect(resolveTableState('2', { 2: { text: '停用', status: 'Error' } })).toEqual({
    label: '停用',
    tone: 'default',
  });
  expect(resolveTableState('WAITING', { WAITING: '待支付' })).toEqual({
    label: '待支付',
    tone: 'warning',
  });
  expect(resolveTableState('SUCCESS', { SUCCESS: '退款成功' })).toEqual({
    label: '退款成功',
    tone: 'success',
  });
  expect(resolveTableState('FAILED', { FAILED: '退款失败' })).toEqual({
    label: '退款失败',
    tone: 'error',
  });
  expect(resolveTableState('other', { WAITING: '待支付' })).toBeUndefined();
});
it('仅金额、数量等业务指标右对齐，不把编号、状态、活动时间当作数字', () => {
  expect(isNumericMeasure('可用库存')).toBe(true);
  expect(isNumericMeasure('最低售价（元）')).toBe(true);
  expect(isNumericMeasure('活动库存')).toBe(true);
  expect(isNumericMeasure('底价（元）')).toBe(true);
  expect(isNumericMeasure('浏览量')).toBe(true);
  expect(isNumericMeasure('售出件数')).toBe(true);
  expect(isNumericMeasure('支付订单数')).toBe(true);
  expect(isNumericMeasure('订单编号')).toBe(false);
  expect(isNumericMeasure('活动时间')).toBe(false);
});

it('列宽按语义：长文本和主实体更宽，数值状态及操作紧凑，原有宽度不压缩重要字段', async () => {
  const { adminColumnKind, adminColumnWidth } = await import('./adminTablePresentation');
  expect(adminColumnKind('商品信息')).toBe('entity');
  expect(adminColumnKind('订单编号')).toBe('identifier');
  expect(adminColumnKind('创建时间')).toBe('time');
  expect(adminColumnKind('活动库存')).toBe('metric');
  expect(adminColumnKind('退款金额（元）')).toBe('metric');
  expect(adminColumnKind('回复状态')).toBe('status');
  expect(adminColumnKind('评价内容')).toBe('long');
  expect(adminColumnWidth('metric', '退款金额（元）', 60)).toBe(120);
  expect(adminColumnWidth('time', '活动时间')).toBe(252);
  expect(adminColumnWidth('action', '操作', 340)).toBe(196);
  expect(adminColumnWidth('entity', '商品信息', 300)).toBe(300);
});

it('运营单元格保留精确金额与服务端本地时间，不猜测单位或时区', () => {
  expect(formatWorkspaceCell('退款金额（元）', '9007199254740993.01')).toBe(
    '9,007,199,254,740,993.01',
  );
  expect(formatWorkspaceCell('佣金（元）', '-12.345')).toBe('-12.345');
  expect(formatWorkspaceCell('售价（元）', 0)).toBe('0.00');
  expect(formatWorkspaceCell('售价（元）', null)).toBe('—');
  expect(formatWorkspaceCell('积分', '100')).toBeUndefined();
  expect(formatWorkspaceCell('创建时间', '2026-12-26T09:07:00')).toBe('2026-12-26 09:07:00');
  expect(formatWorkspaceCell('创建时间', '2026-12-26T09:07:00Z')).toBeUndefined();
  expect(formatWorkspaceCell('活动时间', '2026-12-26')).toBeUndefined();
});
