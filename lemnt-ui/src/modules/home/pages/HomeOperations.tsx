import { getMemberGrowth } from '@/modules/member/account/api/memberApi';
import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useState } from 'react';
import { Alert, Button, Spin } from 'antd';
import {
  DollarOutlined,
  ShoppingCartOutlined,
  CheckCircleOutlined,
  UserOutlined,
  OrderedListOutlined as OrderedIcon,
} from '@ant-design/icons';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { HomeTradeTrend } from './HomeTradeTrend';
import styles from './homePage.module.css';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AdminStatisticCard,
  AdminStatisticGrid,
  AdminStatisticsContent,
  AdminStatisticsSection,
  formatStatisticAmount,
  recentDateRange,
} from '@/shared/components/AdminStatisticsPage';
import { usePermission } from '@/shared/hooks/usePermission';
import {
  getTradeSummary,
  getPaySummary,
  getTradeDays,
} from '@/modules/trade/statistics/api/statisticsApi';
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
  const [trendDays, setTrendDays] = useState<7 | 30>(7);
  const trendRange = recentDateRange(trendDays);
  const hasMember = can('member:user:query');
  const members = useQuery({
    queryKey: ['member', 'growth', range],
    queryFn: () => getMemberGrowth(range),
    enabled: hasMember,
  });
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
  const trend = useQuery({
    queryKey: ['trade', 'statistics', 'days', trendRange],
    queryFn: () => getTradeDays(trendRange),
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
  const menuLink = (component: string, title: string, search = '') => {
    const path = homeShortcuts(menus, [component])[0]?.path;
    return path ? <Link to={path + search}>{title}</Link> : undefined;
  };
  return (
    <AdminStatisticsContent>
      {(hasTrade || hasMember) && (
        <section aria-label={hasTrade ? '今日交易经营' : '今日会员经营'}>
          {trade.isError && (
            <Alert
              type="error"
              title="交易汇总读取失败"
              action={<Button onClick={() => void trade.refetch()}>重试</Button>}
            />
          )}
          {hasMember && members.isError && (
            <Alert
              type="error"
              title="今日新增会员读取失败"
              action={<Button onClick={() => void members.refetch()}>重试</Button>}
            />
          )}
          <AdminStatisticGrid columns={4}>
            {hasTrade && (
              <>
                <AdminStatisticCard
                  title="订单实付金额（元）"
                  value={formatStatisticAmount(tradeValue?.paidPrice)}
                  loading={trade.isLoading}
                  icon={<DollarOutlined />}
                  description={`按订单创建日 · ${range.from}`}
                />
                <AdminStatisticCard
                  title="订单数"
                  description={
                    tradeValue?.paidOrderCount == null
                      ? undefined
                      : `其中已支付 ${tradeValue.paidOrderCount} 笔`
                  }
                  value={tradeValue?.orderCount}
                  loading={trade.isLoading}
                  icon={<ShoppingCartOutlined />}
                />
                <AdminStatisticCard
                  title="下单会员数"
                  value={tradeValue?.buyerCount}
                  loading={trade.isLoading}
                  icon={<UserOutlined />}
                />
              </>
            )}
            {hasMember && (
              <AdminStatisticCard
                title="今日新增会员"
                value={members.isError ? undefined : members.data?.newCount}
                loading={members.isLoading}
                description={'注册日期 · ' + range.from}
                icon={<UserOutlined />}
              />
            )}
          </AdminStatisticGrid>
        </section>
      )}
      {(hasTrade || hasWorkload) && (
        <div className={hasTrade && hasWorkload ? styles.dashboardRow : undefined}>
          {hasTrade && (
            <AdminStatisticsSection
              title={trendDays === 7 ? '经营趋势 · 近七日' : '经营趋势 · 近三十日'}
              extra={
                <div className={styles.trendSwitch}>
                  {([7, 30] as const).map((days) => (
                    <Button
                      key={days}
                      size="small"
                      type={trendDays === days ? 'primary' : 'default'}
                      onClick={() => setTrendDays(days)}
                    >
                      近{days}天
                    </Button>
                  ))}
                  {menuLink('trade/statistics/index', '查看交易统计')}
                </div>
              }
            >
              {trend.isError ? (
                <Alert
                  type="error"
                  title="交易趋势读取失败"
                  action={<Button onClick={() => void trend.refetch()}>重试</Button>}
                />
              ) : (
                <Spin spinning={trend.isLoading}>
                  <HomeTradeTrend rows={trend.data ?? []} />
                </Spin>
              )}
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
              <div className={styles.workloadList}>
                {[
                  {
                    title: '待发货',
                    value: workloadValue?.shipments,
                    icon: <ShoppingCartOutlined />,
                    action: menuLink(
                      'trade/order/index',
                      '查看待发货订单',
                      '?status=AWAITING_SHIPMENT',
                    ),
                  },
                  {
                    title: '待自提',
                    value: workloadValue?.pickups,
                    icon: <CheckCircleOutlined />,
                    action: menuLink(
                      'trade/order/index',
                      '查看待自提订单',
                      '?status=AWAITING_PICKUP',
                    ),
                  },
                  {
                    title: '售后待审核',
                    value: workloadValue?.afterSales,
                    icon: <OrderedIcon />,
                    action: menuLink('trade/refund/index', '售后管理'),
                  },
                  {
                    title: '提现待审核',
                    value: workloadValue?.withdrawals,
                    icon: <DollarOutlined />,
                    action: menuLink('trade/brokerage/withdraws', '提现审核'),
                  },
                ].map((item) => (
                  <div key={item.title} className={styles.workloadRow}>
                    <span className={styles.workloadIcon}>{item.icon}</span>
                    <strong>{item.title}</strong>
                    <span className={styles.workloadCount}>
                      {workload.isLoading ? '…' : (item.value ?? '—')}
                    </span>
                    {item.action}
                  </div>
                ))}
              </div>
            </AdminStatisticsSection>
          )}
        </div>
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
              title="支付渠道收款（元）"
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
      {hasStock && (
        <AdminStatisticsSection
          title="商品库存预警"
          extra={menuLink('mall/spu/index', '查看警戒库存', '?status=LOW_STOCK')}
        >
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
            columns={[
              {
                title: '商品',
                dataIndex: 'name',
                render: (_, row) => (
                  <AdminEntityCell
                    compact
                    title={row.name}
                    description={row.code}
                    image={row.image}
                  />
                ),
              },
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
