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
  CheckCircleOutlined,
  DollarOutlined,
  RollbackOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { usePermission } from '@/shared/hooks/usePermission';
import { getPaySummary, type StatisticsRange } from '../api/statisticsApi';

/** 支付概览页。支付与退款按创建时间归期，钱包三项为全量快照。 */
export default function PayStatisticsPage() {
  const { can } = usePermission();
  const canView = can('trade:payment-statistics:query');
  const [range, setRange] = useAdminListState<StatisticsRange>('range', () => recentDateRange(7));
  const stats = useQuery({
    queryKey: ['pay', 'statistics', range],
    queryFn: () => getPaySummary(range!),
    enabled: canView && !!range,
  });
  const loading = stats.isLoading;
  const data = stats.isError ? undefined : stats.data;

  return (
    <AdminStatisticsPage title="支付概览">
      {!canView ? (
        <Result status="403" title="没有支付概览查询权限" />
      ) : (
        <>
          <AdminDateRangeFilter
            initialRange={range}
            onFinish={setRange}
            loading={stats.isFetching}
          />
          {stats.isError && (
            <Alert
              type="error"
              title="支付概览读取失败"
              description={String(stats.error)}
              action={<Button onClick={() => void stats.refetch()}>重试</Button>}
            />
          )}
          <AdminStatisticGrid columns={4}>
            <AdminStatisticCard
              title="支付成功笔数"
              icon={<CheckCircleOutlined />}
              value={data?.payCount}
              loading={loading}
              description="按支付记录创建时间归期"
            />
            <AdminStatisticCard
              title="支付金额（元）"
              icon={<DollarOutlined />}
              value={formatStatisticAmount(data?.payAmount)}
              loading={loading}
              description="按支付记录创建时间归期"
            />
            <AdminStatisticCard
              title="退款成功笔数"
              icon={<RollbackOutlined />}
              value={data?.refundCount}
              loading={loading}
              description="按退款记录创建时间归期"
            />
            <AdminStatisticCard
              title="退款金额（元）"
              icon={<WalletOutlined />}
              value={formatStatisticAmount(data?.refundAmount)}
              loading={loading}
              description="按退款记录创建时间归期"
            />
          </AdminStatisticGrid>
          <AdminStatisticsSection title="钱包全量快照（不随区间变化）">
            <Spin spinning={loading}>
              <Descriptions
                column={{ xs: 1, sm: 1, md: 2, lg: 3 }}
                size="small"
                layout="vertical"
                colon={false}
                items={[
                  {
                    key: 'b',
                    label: '余额合计（元）',
                    children: formatStatisticAmount(data?.walletBalance) ?? '—',
                  },
                  {
                    key: 'r',
                    label: '累计充值（元）',
                    children: formatStatisticAmount(data?.walletRecharge) ?? '—',
                  },
                  {
                    key: 'e',
                    label: '累计净消费（元）',
                    children: formatStatisticAmount(data?.walletExpense) ?? '—',
                  },
                ]}
              />
            </Spin>
          </AdminStatisticsSection>
        </>
      )}
    </AdminStatisticsPage>
  );
}
