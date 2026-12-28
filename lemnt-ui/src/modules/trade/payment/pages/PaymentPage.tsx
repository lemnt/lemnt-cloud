import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import {
  BusinessDetailLink,
  paymentOrderTarget,
  paymentAfterSaleTarget,
} from '@/shared/components/BusinessDetailLink';
import { useState } from 'react';
import { type ProColumns } from '@ant-design/pro-components';
import { Alert, Button, Card, Result } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/paymentApi';
import PaymentTrendDrawer from './PaymentTrendDrawer';
import type { PaymentRecord, RefundRecord, PaymentFilter, RefundFilter } from '../api/paymentApi';
import { paymentStates, refundStates, transactionStatusTabs } from '../paymentPresentation';
export function PaymentPage() {
  return <TransactionPage refund={false} />;
}
export function PaymentRefundPage() {
  return <TransactionPage refund />;
}
/** 支付与逆向退款分别调用各自契约，管理页不手工制造支付或退款交易。 */
function TransactionPage({ refund }: { refund: boolean }) {
  const { can } = usePermission();
  const prefix = refund ? 'trade:payment-refund' : 'trade:payment';
  const title = refund ? '支付退单' : '支付单';
  const states = refund ? refundStates : paymentStates;
  const [filters, setFilters] = useAdminListState<
    Omit<PaymentFilter & RefundFilter, 'pageNum' | 'pageSize'>
  >('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const [trendOpen, setTrendOpen] = useState(false);
  const canViewTrend = !refund && can('trade:payment:list') && can('trade:wallet-recharge:list');
  const rows = useQuery<{ records: (PaymentRecord | RefundRecord)[]; total: number }>({
    queryKey: ['trade-payment', refund, filters, page],
    queryFn: () =>
      refund ? api.getRefunds({ ...filters, ...page }) : api.getPayments({ ...filters, ...page }),
    enabled: can(prefix + ':list'),
  });
  const columns: ProColumns<PaymentRecord | RefundRecord>[] = [
    ...(refund
      ? [
          {
            title: '退款交易号',
            width: 205,
            dataIndex: 'refundNo',
            search: false,
            render: (_: unknown, row: PaymentRecord | RefundRecord) =>
              'refundNo' in row ? (
                <BusinessDetailLink target="paymentRefund" value={row.refundNo} />
              ) : (
                '—'
              ),
          },
          {
            title: '售后单号',
            width: 198,
            dataIndex: 'afterSaleNo',
            render: (_: unknown, row: PaymentRecord | RefundRecord) =>
              'refundNo' in row ? (
                <BusinessDetailLink
                  target={paymentAfterSaleTarget(row.afterSaleNo)}
                  value={row.afterSaleNo}
                />
              ) : (
                '—'
              ),
          },
        ]
      : []),
    {
      title: refund ? '原支付单号' : '支付单号',
      width: 205,
      dataIndex: 'paymentNo',
      order: 3,
      render: (_, row) => <BusinessDetailLink target="payment" value={row.paymentNo} />,
    },
    {
      title: '订单号',
      width: 198,
      dataIndex: 'orderNo',
      order: 2,
      search: !refund,
      render: (_, row) => (
        <BusinessDetailLink target={paymentOrderTarget(row.orderNo)} value={row.orderNo} />
      ),
    },
    {
      title: '支付渠道',
      width: 110,
      dataIndex: 'channel',
      valueType: 'select',
      search: !refund,
      valueEnum: { ALIPAY: '支付宝', WECHAT: '微信支付', WALLET: '钱包余额', SANDBOX: '沙箱' },
    },
    {
      title: refund ? '退款金额（元）' : '支付金额（元）',
      width: 130,
      dataIndex: 'amount',
      search: false,
    },
    { title: '状态', width: 118, dataIndex: 'status', search: false, valueEnum: states },
    {
      title: '渠道交易号',
      key: 'channelTradeNo',
      width: 190,
      search: false,
      ellipsis: true,
      renderText: (_, row) => ('refundNo' in row ? row.channelRefundNo : row.channelTradeNo) || '—',
    },
  ];
  if (!can(prefix + ':list')) return <Result status="403" title={`没有${title}列表权限`} />;
  return (
    <AdminListPage title={title}>
      <AdminProTable
        fitContent
        loadError={
          rows.isError
            ? {
                title: `${title}读取失败`,
                description: String(rows.error),
                retry: () => rows.refetch(),
              }
            : undefined
        }
        workspaceColumns={{ defaultHidden: refund ? ['orderNo', 'channelTradeNo'] : [] }}
        statusTabs={transactionStatusTabs(states, filters.status, (status) => {
          setFilters((current) => ({ ...current, status }));
          setPage((current) => ({ ...current, pageNum: 1 }));
        })}
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="main"
        options={{ reload: false }}
        toolBarRender={() => [
          ...(canViewTrend
            ? [
                <Button key="trend" onClick={() => setTrendOpen(true)}>
                  到账趋势
                </Button>,
              ]
            : []),
          <Button key="refresh" onClick={() => rows.refetch()} loading={rows.isFetching}>
            刷新
          </Button>,
        ]}
        rowKey={(row) => ('refundNo' in row ? row.refundNo : row.paymentNo)}
        columns={columns}
        dataSource={rows.isError ? [] : (rows.data?.records ?? [])}
        loading={rows.isFetching}

        onSubmit={(v) => {
          setFilters({
            paymentNo: typeof v.paymentNo === 'string' ? v.paymentNo : undefined,
            orderNo: typeof v.orderNo === 'string' ? v.orderNo : undefined,
            afterSaleNo: typeof v.afterSaleNo === 'string' ? v.afterSaleNo : undefined,
            status: filters.status,
            channel: typeof v.channel === 'string' ? v.channel : undefined,
          });
          setPage({ ...page, pageNum: 1 });
        }}
        onReset={() => {
          setFilters({});
          setPage({ ...page, pageNum: 1 });
        }}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: rows.data?.total ?? 0,
          onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
        }}
      />
      {canViewTrend && trendOpen && <PaymentTrendDrawer onClose={() => setTrendOpen(false)} />}
    </AdminListPage>
  );
}
export function PaymentChannelPage() {
  const { can } = usePermission();
  const rows = useQuery({
    queryKey: ['trade-payment', 'channels'],
    queryFn: api.getChannels,
    enabled: can('trade:payment-channel:list'),
  });
  if (!can('trade:payment-channel:list'))
    return <Result status="403" title="没有支付渠道查询权限" />;
  return (
    <AdminListPage title="支持的支付渠道">
      {rows.isError && (
        <Alert
          type="error"
          title="渠道读取失败"
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      )}
      <Card size="small">
        <Table
          rowKey="code"
          loading={rows.isFetching}
          dataSource={rows.isError ? [] : (rows.data ?? [])}
          pagination={false}
          columns={[
            { title: '渠道编码', dataIndex: 'code' },
            { title: '渠道名称', dataIndex: 'name' },
          ]}
        />
      </Card>
    </AdminListPage>
  );
}
