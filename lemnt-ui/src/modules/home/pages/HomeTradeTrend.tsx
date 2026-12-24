import { AdminAmountTrend, amountTrendCoordinates } from '@/shared/components/AdminAmountTrend';
import type { TradeDay } from '@/modules/trade/statistics/api/statisticsApi';

export function trendCoordinates(rows: TradeDay[]) {
  return amountTrendCoordinates(rows.map((row) => ({ day: row.day, amount: row.paidPrice })));
}

export function HomeTradeTrend({ rows }: { rows: TradeDay[] }) {
  return (
    <AdminAmountTrend
      rows={rows.map((row) => ({ day: row.day, amount: row.paidPrice }))}
      label="支付金额"
      emptyText="暂无真实交易统计"
    />
  );
}
