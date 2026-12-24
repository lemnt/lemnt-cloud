import { useId } from 'react';
import { Empty } from 'antd';
import { formatStatisticAmount } from './AdminStatisticsPage';
import styles from './adminAmountTrend.module.css';

export interface AmountDay {
  day: string;
  amount: string;
}

/** 使用分为单位计算图形位置；展示和提示保留原始十进制金额字符串。 */
export function amountTrendCoordinates(rows: readonly AmountDay[]) {
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day));
  const cents = sorted.map(({ amount }) => {
    const [integer, fraction = ''] = amount.split('.');
    return BigInt(integer) * 100n + BigInt(fraction.padEnd(2, '0'));
  });
  const max = cents.reduce((a, b) => (a > b ? a : b), 0n);
  return sorted.map((row, index) => ({
    ...row,
    x: sorted.length < 2 ? 360 : 42 + (index * 636) / (sorted.length - 1),
    y: max === 0n ? 148 : 148 - Number((cents[index] * 12200n) / max) / 100,
  }));
}

export function AdminAmountTrend({
  rows,
  label,
  emptyText = '暂无真实统计数据',
}: {
  rows: readonly AmountDay[];
  label: string;
  emptyText?: string;
}) {
  const gradient = useId();
  if (!rows.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />;
  const points = amountTrendCoordinates(rows);
  const path = points.map(({ x, y }) => `${x},${y}`).join(' ');
  const first = points[0];
  const last = points.at(-1)!;
  const labelEvery = Math.max(1, Math.ceil(points.length / 7));
  return (
    <div className={styles.trend} aria-label={label}>
      <svg viewBox="0 0 720 180" role="img" aria-label={label}>
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--ant-color-primary)" stopOpacity=".2" />
            <stop offset="100%" stopColor="var(--ant-color-primary)" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[26, 56, 87, 117, 148].map((y) => (
          <line
            key={y}
            x1="36"
            x2="690"
            y1={y}
            y2={y}
            stroke="var(--ant-color-border-secondary)"
            strokeDasharray="4 4"
          />
        ))}
        {points.length > 1 && (
          <polygon points={`${first.x},148 ${path} ${last.x},148`} fill={`url(#${gradient})`} />
        )}
        <polyline
          points={path}
          fill="none"
          stroke="var(--ant-color-primary)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {points.map((point, index) => (
          <g key={point.day}>
            <circle
              cx={point.x}
              cy={point.y}
              r={points.length > 31 ? 2 : 4}
              fill="var(--ant-color-primary)"
            >
              <title>
                {point.day}：¥{formatStatisticAmount(point.amount)}
              </title>
            </circle>
            {(index % labelEvery === 0 || index === points.length - 1) && (
              <text
                x={point.x}
                y="170"
                textAnchor="middle"
                fontSize="11"
                fill="var(--ant-color-text-tertiary)"
              >
                {point.day.slice(5)}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className={styles.note}>
        最近统计 {last.day} · {label} ¥{formatStatisticAmount(last.amount)}
      </div>
    </div>
  );
}
