import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  AdminDateRangeFilter,
  AdminStatisticCard,
  AdminStatisticGrid,
  AdminStatisticsContent,
  AdminStatisticsPage,
  AdminStatisticsSection,
  formatStatisticAmount,
  recentDateRange,
} from './AdminStatisticsPage';

describe('统一统计布局', () => {
  it('保留精确金额字符串、小数位及缺省值，不把无数据显示成零', () => {
    expect(formatStatisticAmount('9007199254740993.12')).toBe('9,007,199,254,740,993.12');
    expect(formatStatisticAmount('12.3')).toBe('12.30');
    expect(formatStatisticAmount('0')).toBe('0.00');
    expect(formatStatisticAmount(undefined)).toBeUndefined();
    const html = renderToStaticMarkup(
      <AdminStatisticsContent>
        <AdminStatisticGrid>
          <AdminStatisticCard
            title="精确金额"
            value={formatStatisticAmount('9007199254740993.12')}
          />
          <AdminStatisticCard title="缺省指标" />
          <AdminStatisticCard title="真实零值" value={0} />
        </AdminStatisticGrid>
      </AdminStatisticsContent>,
    );
    expect(html).toContain('9,007,199,254,740,993.12');
    expect(html).toContain('—');
    expect(html).toContain('真实零值');
    expect(html).toContain('admin-statistic-grid');
  });

  it('整页提供一致页头、日期筛选区和明细卡片', () => {
    const html = renderToStaticMarkup(
      <AdminStatisticsPage title="统计示例">
        <AdminDateRangeFilter onFinish={() => undefined} />
        <AdminStatisticsSection title="按日明细">明细数据</AdminStatisticsSection>
      </AdminStatisticsPage>,
    );
    expect(html).toContain('统计示例');
    expect(html).toContain('开始日期');
    expect(html).toContain('结束日期');
    expect(html).toContain('按日明细');
    expect(html).toContain('明细数据');
  });
});

it('快捷日期以本地日历计算，包含今天且跨月不丢天数', () => {
  const now = new Date(2026, 11, 3, 23, 59);
  expect(recentDateRange(1, now)).toEqual({ from: '2026-12-03', to: '2026-12-03' });
  expect(recentDateRange(7, now)).toEqual({ from: '2026-11-27', to: '2026-12-03' });
});
