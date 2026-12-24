import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MemberGrowthOverview, provinceDistribution } from './MemberStatisticsDrawer';

describe('会员统计展示', () => {
  it('查询前仍展示四项指标，不把未知计数当作零', () => {
    const html = renderToStaticMarkup(<MemberGrowthOverview loading={false} />);
    for (const label of ['会员总数', '区间新增', '区间活跃', '今日新增'])
      expect(html).toContain(label);
    expect(html).toContain('新增环比：—');
    expect(html).not.toMatch(/>0</);
  });

  it('新增环比对应区间新增，真实零值不丢失', () => {
    const html = renderToStaticMarkup(
      <MemberGrowthOverview
        loading={false}
        data={{
          totalCount: 122,
          newCount: 6,
          activeCount: 32,
          todayCount: 0,
          previousNewCount: 4,
          newCountGrowth: 50,
        }}
      />,
    );
    const newCount = html.indexOf('区间新增');
    const growth = html.indexOf('新增环比：+50%');
    const activeCount = html.indexOf('区间活跃');
    expect(newCount).toBeGreaterThanOrEqual(0);
    expect(growth).toBeGreaterThan(newCount);
    expect(activeCount).toBeGreaterThan(growth);
    expect(html).toContain('>0<');
  });

  it('上期新增为零时增长率为空，不虚构零增长', () => {
    const html = renderToStaticMarkup(
      <MemberGrowthOverview
        loading={false}
        data={{
          totalCount: 10,
          newCount: 2,
          activeCount: 3,
          todayCount: 1,
          previousNewCount: 0,
          newCountGrowth: null,
        }}
      />,
    );
    expect(html).toContain('新增环比：—');
    expect(html).not.toContain('新增环比：0%');
  });

  it('新增下降时保留负号，零环比仍为真实零值', () => {
    for (const rate of [-50, 0]) {
      const html = renderToStaticMarkup(
        <MemberGrowthOverview
          loading={false}
          data={{
            totalCount: 10,
            newCount: rate === 0 ? 4 : 2,
            activeCount: 3,
            todayCount: 1,
            previousNewCount: 4,
            newCountGrowth: rate,
          }}
        />,
      );
      expect(html).toContain(`新增环比：${rate}%`);
    }
  });

  it('按真实地区树归并记录，并保留未匹配地区与空地区人数', () => {
    expect(
      provinceDistribution(
        [
          { value: 101, count: 3 },
          { value: 102, count: 5 },
          { value: 2, count: 2 },
          { value: 999, count: 2 },
          { value: null, count: 1 },
        ],
        [
          {
            id: 1,
            name: '甲省',
            children: [
              { id: 101, name: '甲市', children: [{ id: 102, name: '甲区', children: [] }] },
            ],
          },
          { id: 2, name: '乙省', children: [] },
        ],
      ),
    ).toEqual([
      { id: 1, name: '甲省', count: 8 },
      { id: 0, name: '未知', count: 3 },
      { id: 2, name: '乙省', count: 2 },
    ]);
  });
});
