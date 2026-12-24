import { Alert, Button, Table } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AdminStatisticCard,
  AdminStatisticGrid,
  AdminStatisticsContent,
  AdminStatisticsSection,
  formatStatisticAmount,
} from '@/shared/components/AdminStatisticsPage';
import { usePermission } from '@/shared/hooks/usePermission';
import { getTradeSummary, getPaySummary } from '@/modules/trade/statistics/api/statisticsApi';
import { getOrderWorkload } from '@/modules/trade/fulfillment/api/fulfillmentApi';
import { fulfillmentKeys } from '@/modules/trade/fulfillment/constants';
import { getSpuList, getSpuStatusCounts } from '@/modules/mall/catalog/api/catalogApi';
import { catalogKeys } from '@/modules/mall/catalog/hooks/catalogKeys';
import type { Spu, SpuQuery } from '@/modules/mall/catalog/types';
import { useSession } from '@/stores/userStore';
import { homeShortcuts } from '../homeNavigation';

export function localTodayRange(now = new Date()) {
  const day = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
  return { from: day, to: day };
}

export function HomeOperations() {
  const { can } = usePermission();
  const menus = useSession((state) => state.menus);
  const range = localTodayRange();
  const hasTrade = can('trade:statistics:query');
  const hasPay = can('trade:payment-statistics:query');
  const hasWorkload =
    can('trade:fulfillment:list') && can('trade:after-sale:list') && can('trade:brokerage:list');
  const hasStock = can('product:spu:list');
  const trade = useQuery({
    queryKey: ['trade', 'statistics', 'summary', range],
    queryFn: () => getTradeSummary(range),
    enabled: hasTrade,
  });
  const pay = useQuery({
    queryKey: ['pay', 'statistics', range],
    queryFn: () => getPaySummary(range),
    enabled: hasPay,
  });
  const workload = useQuery({
    queryKey: fulfillmentKeys.orderWorkload,
    queryFn: getOrderWorkload,
    enabled: hasWorkload,
  });
  const counts = useQuery({
    queryKey: catalogKeys.counts({}),
    queryFn: () => getSpuStatusCounts({}),
    enabled: hasStock,
  });
  const stockQuery: SpuQuery = { stockStatus: 'LOW_STOCK', pageNum: 1, pageSize: 5 };
  const stock = useQuery({
    queryKey: catalogKeys.spus(stockQuery),
    queryFn: () => getSpuList(stockQuery),
    enabled: hasStock,
  });
  const tradeValue = trade.isError ? undefined : trade.data;
  const payValue = pay.isError ? undefined : pay.data;
  const workloadValue = workload.isError ? undefined : workload.data;
  const countValue = counts.isError ? undefined : counts.data;
  const menuLink = (component: string, title: string) => {
    const path = homeShortcuts(menus, [component])[0]?.path;
    return path ? <Link to={path}>{title}</Link> : undefined;
  };
  return (
    <AdminStatisticsContent>
      {hasTrade && (
        <AdminStatisticsSection
          title={'今日交易经营 · ' + range.from}
          extra={menuLink('trade/statistics/index', '查看交易统计')}
        >
          {trade.isError && (
            <Alert
              type="error"
              title="交易汇总读取失败"
              action={<Button onClick={() => void trade.refetch()}>重试</Button>}
            />
          )}
          <AdminStatisticGrid columns={4}>
            <AdminStatisticCard
              title="订单数"
              value={tradeValue?.orderCount}
              loading={trade.isLoading}
            />
            <AdminStatisticCard
              title="已支付订单数"
              value={tradeValue?.paidOrderCount}
              loading={trade.isLoading}
            />
            <AdminStatisticCard
              title="下单会员数"
              value={tradeValue?.buyerCount}
              loading={trade.isLoading}
            />
            <AdminStatisticCard
              title="支付金额（元）"
              value={formatStatisticAmount(tradeValue?.paidPrice)}
              loading={trade.isLoading}
            />
          </AdminStatisticGrid>
        </AdminStatisticsSection>
      )}
      {hasPay && (
        <AdminStatisticsSection
          title={'今日支付与退款 · ' + range.from}
          extra={menuLink('trade/statistics/pay/index', '查看支付概览')}
        >
          {pay.isError && (
            <Alert
              type="error"
              title="支付汇总读取失败"
              action={<Button onClick={() => void pay.refetch()}>重试</Button>}
            />
          )}
          <AdminStatisticGrid columns={4}>
            <AdminStatisticCard
              title="支付成功笔数"
              value={payValue?.payCount}
              loading={pay.isLoading}
            />
            <AdminStatisticCard
              title="支付金额（元）"
              value={formatStatisticAmount(payValue?.payAmount)}
              loading={pay.isLoading}
            />
            <AdminStatisticCard
              title="退款成功笔数"
              value={payValue?.refundCount}
              loading={pay.isLoading}
            />
            <AdminStatisticCard
              title="退款金额（元）"
              value={formatStatisticAmount(payValue?.refundAmount)}
              loading={pay.isLoading}
            />
          </AdminStatisticGrid>
        </AdminStatisticsSection>
      )}
      {hasWorkload && (
        <AdminStatisticsSection
          title="实时交易待办"
          extra={menuLink('trade/order/index', '查看订单')}
        >
          {workload.isError && (
            <Alert
              type="error"
              title="待办读取失败"
              action={<Button onClick={() => void workload.refetch()}>重试</Button>}
            />
          )}
          <AdminStatisticGrid columns={4}>
            <AdminStatisticCard
              title="待发货"
              value={workloadValue?.shipments}
              loading={workload.isLoading}
              description={menuLink('trade/order/index', '订单管理')}
            />
            <AdminStatisticCard
              title="待自提"
              value={workloadValue?.pickups}
              loading={workload.isLoading}
              description={menuLink('trade/pick-up-verify/index', '自提核销')}
            />
            <AdminStatisticCard
              title="售后待审核"
              value={workloadValue?.afterSales}
              loading={workload.isLoading}
              description={menuLink('trade/refund/index', '售后管理')}
            />
            <AdminStatisticCard
              title="提现待审核"
              value={workloadValue?.withdrawals}
              loading={workload.isLoading}
              description={menuLink('trade/brokerage/index', '分销管理')}
            />
          </AdminStatisticGrid>
        </AdminStatisticsSection>
      )}
      {hasStock && (
        <AdminStatisticsSection title="商品库存预警" extra={menuLink('mall/spu/index', '查看商品')}>
          {counts.isError && (
            <Alert
              type="error"
              title="商品状态统计读取失败"
              action={<Button onClick={() => void counts.refetch()}>重试</Button>}
            />
          )}
          <AdminStatisticGrid columns={2}>
            <AdminStatisticCard
              title="售罄商品数"
              value={countValue?.soldOut}
              loading={counts.isLoading}
            />
            <AdminStatisticCard
              title="警戒库存商品数"
              value={countValue?.lowStock}
              loading={counts.isLoading}
            />
          </AdminStatisticGrid>
          {stock.isError && (
            <Alert
              type="error"
              title="警戒库存明细读取失败"
              action={<Button onClick={() => void stock.refetch()}>重试</Button>}
            />
          )}
          <Table<Spu>
            rowKey="id"
            size="small"
            loading={stock.isFetching}
            dataSource={stock.isError ? [] : (stock.data?.data ?? [])}
            pagination={false}
            title={() => '警戒库存商品（前 5 项）'}
            scroll={{ x: 480 }}
            columns={[
              { title: '商品名称', dataIndex: 'name' },
              { title: '商品编号', dataIndex: 'id' },
              {
                title: '库存',
                dataIndex: 'stock',
                render: (value) => value ?? '—',
                align: 'right',
              },
            ]}
          />
        </AdminStatisticsSection>
      )}
    </AdminStatisticsContent>
  );
}
