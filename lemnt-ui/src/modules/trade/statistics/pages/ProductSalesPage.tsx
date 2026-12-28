import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Radio, Result } from 'antd';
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
  ShoppingOutlined,
  AppstoreOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import { AdminAmountTrend } from '@/shared/components/AdminAmountTrend';
import { usePermission } from '@/shared/hooks/usePermission';
import {
  getProductSalesDays,
  getProductSalesRank,
  getProductSalesSummary,
  type StatisticsRange,
} from '../api/statisticsApi';

/** 商品销售统计页。销售事实在交易上下文，接口路径为 /trade/admin/statistics/products/*。 */
export default function ProductSalesPage() {
  const { can } = usePermission();
  const allowed = can('trade:statistics:query');
  const [range, setRange] = useAdminListState<StatisticsRange>('range', () => recentDateRange(7));
  const [sort, setSort] = useAdminListState<'QUANTITY' | 'AMOUNT'>('sort', 'QUANTITY');
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const enabled = allowed && !!range;

  const summary = useQuery({
    queryKey: ['product', 'sales', 'summary', range],
    queryFn: () => getProductSalesSummary(range!),
    enabled,
  });
  const days = useQuery({
    queryKey: ['product', 'sales', 'days', range],
    queryFn: () => getProductSalesDays(range!),
    enabled,
  });
  const rank = useQuery({
    queryKey: ['product', 'sales', 'rank', range, sort, page],
    queryFn: () => getProductSalesRank(range!, sort, page.pageNum, page.pageSize),
    enabled,
  });
  const error = summary.error ?? days.error ?? rank.error;
  const totals = summary.isError ? undefined : summary.data;
  const ranking = rank.isError ? undefined : rank.data;

  if (!allowed) {
    return (
      <AdminStatisticsPage title="商品销售统计">
        <Result status="403" title="没有商品销售统计查询权限" />
      </AdminStatisticsPage>
    );
  }

  return (
    <AdminStatisticsPage title="商品销售统计">
      <AdminDateRangeFilter
        initialRange={range}
        onFinish={(values) => {
          setRange(values);
          setPage({ ...page, pageNum: 1 });
        }}
        loading={summary.isFetching || days.isFetching || rank.isFetching}
      />
      {error && (
        <Alert
          type="error"
          title="商品销售统计读取失败"
          description={String(error)}
          action={
            <Button
              onClick={() => void Promise.all([summary.refetch(), days.refetch(), rank.refetch()])}
            >
              重试
            </Button>
          }
        />
      )}

      <AdminStatisticGrid>
        <AdminStatisticCard
          title="在售出单SPU数"
          icon={<ShoppingOutlined />}
          value={totals?.spuCount}
          loading={summary.isLoading}
        />
        <AdminStatisticCard
          title="售出SKU数"
          icon={<AppstoreOutlined />}
          value={totals?.skuCount}
          loading={summary.isLoading}
        />
        <AdminStatisticCard
          title="已售件数"
          icon={<ShoppingCartOutlined />}
          value={totals?.saleQuantity}
          loading={summary.isLoading}
        />
        <AdminStatisticCard
          title="销售额（元）"
          icon={<DollarOutlined />}
          value={formatStatisticAmount(totals?.saleAmount)}
          loading={summary.isLoading}
        />
      </AdminStatisticGrid>

      <AdminStatisticsSection title="商品销售金额趋势">
        <AdminAmountTrend
          rows={(days.isError ? [] : (days.data ?? [])).map((day) => ({
            day: day.day,
            amount: day.saleAmount,
          }))}
          label="销售金额"
          emptyText={!enabled ? '请选择统计日期后查询' : days.isError ? '数据读取失败' : '暂无数据'}
        />
      </AdminStatisticsSection>
      <AdminStatisticsSection title="按日销售">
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
            { title: '售出件数', dataIndex: 'saleQuantity', align: 'right' },
            {
              title: '销售额（元）',
              dataIndex: 'saleAmount',
              align: 'right',
              render: formatStatisticAmount,
            },
            { title: '退货件数', dataIndex: 'refundQuantity', align: 'right' },
          ]}
        />
      </AdminStatisticsSection>

      <AdminStatisticsSection
        title="销售排行"
        extra={
          <Radio.Group
            size="small"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as 'QUANTITY' | 'AMOUNT');
              setPage({ ...page, pageNum: 1 });
            }}
            options={[
              { label: '按销量', value: 'QUANTITY' },
              { label: '按销售额', value: 'AMOUNT' },
            ]}
            optionType="button"
          />
        }
      >
        <Table
          size="small"
          rowKey="spuId"
          loading={rank.isLoading}
          dataSource={ranking?.rows ?? []}
          locale={{
            emptyText: !enabled
              ? '请选择统计日期后查询'
              : rank.isError
                ? '数据读取失败'
                : '暂无数据',
          }}
          pagination={{
            current: page.pageNum,
            pageSize: page.pageSize,
            total: ranking?.total,
            showSizeChanger: false,
            onChange: (pageNum) => setPage({ ...page, pageNum }),
          }}
          columns={[
            { title: 'SPU编号', dataIndex: 'spuId', align: 'right' },
            {
              title: '商品名称',
              dataIndex: 'spuName',
              width: 240,
              render: (_, row) => (
                <BusinessDetailLink target="spu" value={row.spuId}>
                  {row.spuName}
                </BusinessDetailLink>
              ),
            },
            { title: '售出件数', dataIndex: 'saleQuantity', align: 'right' },
            {
              title: '销售额（元）',
              dataIndex: 'saleAmount',
              align: 'right',
              render: formatStatisticAmount,
            },
            { title: '订单数', dataIndex: 'orderCount', align: 'right' },
          ]}
        />
      </AdminStatisticsSection>
    </AdminStatisticsPage>
  );
}
