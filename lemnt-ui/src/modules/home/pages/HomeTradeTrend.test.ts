import { expect, it } from 'vitest';
import { trendCoordinates } from './HomeTradeTrend';
import type { TradeDay } from '@/modules/trade/statistics/api/statisticsApi';

it('统计金额不同小数位等值、按日期排序、缺失不补假数据', () => {
  const make = (day: string, paidPrice: string): TradeDay => ({
    day,
    paidPrice,
    orderCount: 0,
    paidOrderCount: 0,
    orderPrice: paidPrice,
    refundPrice: '0',
  });
  const points = trendCoordinates([
    make('2026-12-24', '10.50'),
    make('2026-12-23', '10.5'),
    make('2026-12-25', '9007199254740993.01'),
  ]);
  expect(points[0].day).toBe('2026-12-23');
  expect(points[0].y).toBe(points[1].y);
  expect(points[2].y).toBe(26);
  expect(points[2].amount).toBe('9007199254740993.01');
  expect(trendCoordinates([])).toEqual([]);
});
