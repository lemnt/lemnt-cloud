import { Link } from 'react-router-dom';
import { findComponentPath } from '@/layouts/navigationDomains';
import { useSession } from '@/stores/userStore';
import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import {
  BusinessDetailLink,
  paymentOrderTarget,
  paymentAfterSaleTarget,
} from '@/shared/components/BusinessDetailLink';
import { useState } from 'react';
import { type ProColumns } from '@ant-design/pro-components';
import * as config from '../api/payConfigApi';
import { PayChannelConfigForm, payChannelEditorValues } from '../components/PayChannelConfigForm';
import { DrawerForm } from '@ant-design/pro-components';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Result, App } from 'antd';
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
  const menus = useSession((s) => s.menus);
  const menuPath = can(refund ? 'trade:payment:list' : 'trade:payment-refund:list')
    ? findComponentPath(menus, refund ? 'trade/payment/index' : 'trade/payment-refund/index')
    : undefined;
  const otherPath =
    menuPath?.startsWith('/') && !menuPath.startsWith('//') && !menuPath.includes('\\')
      ? menuPath
      : undefined;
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
            order: 4,
            fieldProps: { maxLength: 40 },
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
      title: refund ? '原业务订单号' : '订单号',
      width: 198,
      dataIndex: 'orderNo',
      order: 2,
      fieldProps: { maxLength: 40 },
      render: (_, row) => (
        <BusinessDetailLink target={paymentOrderTarget(row.orderNo)} value={row.orderNo} />
      ),
    },
    {
      title: '支付渠道',
      width: 110,
      dataIndex: 'channel',
      valueType: 'select',
      search: true,
      valueEnum: { ALIPAY: '支付宝', WECHAT: '微信支付', WALLET: '钱包余额', SANDBOX: '沙箱' },
    },
    {
      title: refund ? '退款金额（元）' : '支付金额（元）',
      width: 130,
      dataIndex: 'amount',
      align: 'right',
      search: false,
    },
    { title: '状态', width: 118, dataIndex: 'status', search: false, valueEnum: states },
    {
      title: refund ? '渠道退款号' : '渠道交易号',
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
          ...(otherPath
            ? [
                <Link key="switch" to={otherPath}>
                  {refund ? '查看支付单' : '查看支付退单'}
                </Link>,
              ]
            : []),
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
            refundNo: typeof v.refundNo === 'string' ? v.refundNo : undefined,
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
  const { message } = App.useApp();
  const cache = useQueryClient();
  const [editing, setEditing] = useState<{
    def: config.ChannelDefinition;
    value?: config.PayChannelConfig;
  }>();
  const allowed = can('trade:payment-channel:list');
  const configure = allowed && can('trade:pay-channel:list');
  const rows = useQuery({ ...config.definitionsQuery, enabled: allowed });
  const configs = useQuery({
    queryKey: ['trade:pay-channel', 'supported'],
    enabled: configure && !!rows.data,
    queryFn: () => config.getPayChannels({ pageNum: 1, pageSize: 100 }, rows.data ?? []),
  });
  const saved = (code: string) => configs.data?.records.find((c) => c.code === code);
  if (!allowed) return <Result status="403" title="没有支付渠道查询权限" />;
  return (
    <AdminListPage title="支持的支付渠道">
      {(rows.isError || configs.isError) && (
        <Alert
          type="error"
          title="渠道读取失败"
          action={
            <Button onClick={() => (rows.isError ? rows.refetch() : configs.refetch())}>
              重试
            </Button>
          }
        />
      )}
      <Card size="small">
        <Table<config.ChannelDefinition>
          rowKey="code"
          loading={rows.isFetching || configs.isFetching}
          dataSource={rows.data?.filter((d) => d.selectable || saved(d.code)) ?? []}
          pagination={false}
          columns={[
            {
              title: '支付渠道',
              dataIndex: 'name',
              render: (_, d) => (
                <>
                  <img
                    alt=""
                    width={32}
                    height={32}
                    style={{ objectFit: 'contain', marginRight: 8, verticalAlign: 'middle' }}
                    src={saved(d.code)?.iconUrl || d.defaultIcon}
                  />
                  {d.name}
                </>
              ),
            },
            { title: '渠道编码', dataIndex: 'code' },
            { title: '内置参数', render: (_, d) => d.fields.length + ' 项' },
            ...(configure
              ? [
                  {
                    title: '渠道别名',
                    render: (_: unknown, d: config.ChannelDefinition) =>
                      saved(d.code)?.alias || '—',
                  },
                  {
                    title: '状态',
                    render: (_: unknown, d: config.ChannelDefinition) =>
                      !d.selectable
                        ? '环境未开放'
                        : !saved(d.code)
                          ? '未配置'
                          : saved(d.code)?.status === 0
                            ? '启用'
                            : '停用',
                  },
                  {
                    title: '操作',
                    render: (_: unknown, d: config.ChannelDefinition) => {
                      const value = saved(d.code);
                      if (
                        configs.isError ||
                        !configs.data ||
                        !(value
                          ? can('trade:pay-channel:update') && can('trade:pay-channel:query')
                          : can('trade:pay-channel:create'))
                      )
                        return '—';
                      return (
                        <Button type="link" onClick={() => setEditing({ def: d, value })}>
                          配置
                        </Button>
                      );
                    },
                  },
                ]
              : []),
          ]}
        />
      </Card>
      {editing && (
        <DrawerForm<config.PayChannelValues>
          open
          title={editing.def.name + ' · 渠道配置'}
          width="min(760px, 100vw)"
          drawerProps={{ maskClosable: false }}
          onOpenChange={(open) => {
            if (!open) setEditing(undefined);
          }}
          initialValues={{
            ...payChannelEditorValues(editing.value, rows.data ?? []),
            code: editing.def.code,
          }}
          onFinish={async (values) => {
            try {
              await config.savePayChannel(
                editing.value?.id ?? null,
                { ...values, code: editing.def.code },
                rows.data ?? [],
              );
            } catch {
              message.error('保存失败，请检查参数名称、必填项及图标地址');
              return false;
            }
            message.success('渠道配置已保存');
            await cache.invalidateQueries({ queryKey: ['trade:pay-channel'] });
            return true;
          }}
        >
          <PayChannelConfigForm
            definitions={rows.data ?? []}
            value={editing.value}
            fixedCode={editing.def.code}
            readOnly={false}
          />
        </DrawerForm>
      )}
    </AdminListPage>
  );
}
