import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Descriptions, Result, Spin } from 'antd';
import {
  AdminDateRangeFilter,
  recentDateRange,
  AdminStatisticCard,
  AdminStatisticGrid,
  AdminStatisticsPage,
  AdminStatisticsSection,
  formatStatisticAmount,
} from '@/shared/components/AdminStatisticsPage';
import {
  DollarOutlined,
  ShoppingCartOutlined,
  CheckCircleOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { AdminAmountTrend } from '@/shared/components/AdminAmountTrend';
import { usePermission } from '@/shared/hooks/usePermission';
import {
  getTradeComparison,
  getTradeDays,
  getTradeSummary,
  type StatisticsRange,
} from '../api/statisticsApi';

function growthText(value: number | null | undefined): string {
  if (value === undefined) return '—';
  if (value === null) return '上期无数据';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value}%`;
}

/** 交易统计页：区间汇总、环比与按日明细。已支付含已退款订单，退款金额单独列示。 */
export default function TradeStatisticsPage() {
  const { can } = usePermission();
  const allowed = can('trade:statistics:query');
  const [range, setRange] = useAdminListState<StatisticsRange>('range', () => recentDateRange(7));
  const enabled = allowed && !!range;
  const summary = useQuery({
    queryKey: ['trade', 'statistics', 'summary', range],
    queryFn: () => getTradeSummary(range!),
    enabled,
  });
  const comparison = useQuery({
    queryKey: ['trade', 'statistics', 'comparison', range],
    queryFn: () => getTradeComparison(range!),
    enabled,
  });
  const days = useQuery({
    queryKey: ['trade', 'statistics', 'days', range],
    queryFn: () => getTradeDays(range!),
    enabled,
  });
  const error = summary.error ?? comparison.error ?? days.error;
  const totals = summary.isError ? undefined : summary.data;
  const comparisonData = comparison.isError ? undefined : comparison.data;

  if (!allowed) {
    return (
      <AdminStatisticsPage title="交易统计">
        <Result status="403" title="没有交易统计查询权限" />
      </AdminStatisticsPage>
    );
  }

  return (
    <AdminStatisticsPage title="交易统计">
      <AdminDateRangeFilter
        initialRange={range}
        onFinish={setRange}
        loading={summary.isFetching || comparison.isFetching || days.isFetching}
      />
      {error && (
        <Alert
          type="error"
          title="交易统计读取失败"
          description={String(error)}
          action={
            <Button
              onClick={() =>
                void Promise.all([summary.refetch(), comparison.refetch(), days.refetch()])
              }
            >
              重试
            </Button>
          }
        />
      )}

      <AdminStatisticGrid>
        <AdminStatisticCard
          title="订单数"
          icon={<ShoppingCartOutlined />}
          value={totals?.orderCount}
          loading={summary.isLoading}
        />
        <AdminStatisticCard
          title="已支付订单数"
          icon={<CheckCircleOutlined />}
          value={totals?.paidOrderCount}
          loading={summary.isLoading}
        />
        <AdminStatisticCard
          title="下单会员数"
          icon={<UserOutlined />}
          value={totals?.buyerCount}
          loading={summary.isLoading}
        />
        <AdminStatisticCard
          title="支付金额（元）"
          icon={<DollarOutlined />}
          value={formatStatisticAmount(totals?.paidPrice)}
          loading={summary.isLoading}
        />
      </AdminStatisticGrid>

      <AdminStatisticsSection title="支付金额趋势">
        <Spin spinning={days.isLoading}>
          <AdminAmountTrend
            rows={(days.isError ? [] : (days.data ?? [])).map((day) => ({
              day: day.day,
              amount: day.paidPrice,
            }))}
            label="支付金额"
            emptyText={
              !enabled ? '请选择统计日期后查询' : days.isError ? '数据读取失败' : '暂无数据'
            }
          />
        </Spin>
      </AdminStatisticsSection>
      <AdminStatisticsSection title="区间明细">
        <Spin spinning={summary.isLoading}>
          <Descriptions
            column={{ xs: 1, sm: 1, md: 2, lg: 3 }}
            size="small"
            layout="vertical"
            colon={false}
            items={[
              {
                key: '1',
                label: '订单应付总额（元）',
                children: formatStatisticAmount(totals?.orderPrice) ?? '—',
              },
              {
                key: '2',
                label: '商品优惠合计（元）',
                children: formatStatisticAmount(totals?.discountPrice) ?? '—',
              },
              {
                key: '3',
                label: '实收运费（元）',
                children: formatStatisticAmount(totals?.deliveryPrice) ?? '—',
              },
              {
                key: '4',
                label: '改价合计（元）',
                children: formatStatisticAmount(totals?.adjustmentPrice) ?? '—',
              },
              { key: '5', label: '使用积分', children: totals?.usePoint ?? '—' },
              { key: '6', label: '赠送积分', children: totals?.givePoint ?? '—' },
              { key: '7', label: '退款笔数', children: totals?.refundCount ?? '—' },
              {
                key: '8',
                label: '退款金额（元）',
                children: formatStatisticAmount(totals?.refundPrice) ?? '—',
              },
            ]}
          />
        </Spin>
      </AdminStatisticsSection>

      <AdminStatisticsSection title="环比上一等长区间">
        <AdminStatisticGrid columns={2}>
          <AdminStatisticCard
            title="新增订单环比"
            value={growthText(comparisonData?.orderCountGrowth)}
            loading={comparison.isLoading}
            description={<>上期订单数：{comparisonData?.previous.orderCount ?? '—'}</>}
          />
          <AdminStatisticCard
            title="支付金额环比"
            value={growthText(comparisonData?.paidPriceGrowth)}
            loading={comparison.isLoading}
            description={
              <>
                上期支付金额（元）：
                {formatStatisticAmount(comparisonData?.previous.paidPrice) ?? '—'}
              </>
            }
          />
        </AdminStatisticGrid>
      </AdminStatisticsSection>

      <AdminStatisticsSection title="按日明细">
        <Table
          size="small"
          rowKey="day"
          loading={days.isLoading}
          dataSource={days.isError ? [] : (days.data ?? [])}
          locale={{
            emptyText: !enabled
              ? '请选择统计日期后查询'
              : days.isError
                ? '数据读取失败'
                : '暂无数据',
          }}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          columns={[
            { title: '日期', dataIndex: 'day' },
            { title: '订单数', dataIndex: 'orderCount', align: 'right' },
            { title: '支付订单数', dataIndex: 'paidOrderCount', align: 'right' },
            {
              title: '订单金额（元）',
              dataIndex: 'orderPrice',
              align: 'right',
              render: formatStatisticAmount,
            },
            {
              title: '支付金额（元）',
              dataIndex: 'paidPrice',
              align: 'right',
              render: formatStatisticAmount,
            },
            {
              title: '退款金额（元）',
              dataIndex: 'refundPrice',
              align: 'right',
              render: formatStatisticAmount,
            },
          ]}
        />
      </AdminStatisticsSection>
    </AdminStatisticsPage>
  );
}
