import { expect, it } from 'vitest';
import { isNumericMeasure, resolveTableState } from './adminTablePresentation';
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
  expect(isNumericMeasure('订单编号')).toBe(false);
  expect(isNumericMeasure('活动时间')).toBe(false);
});
