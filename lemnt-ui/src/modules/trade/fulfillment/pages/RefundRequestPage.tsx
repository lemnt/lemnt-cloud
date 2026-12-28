import { MemberQuickLink } from '@/modules/member/account/components/MemberQuickLink';
import { positiveId } from '@/modules/mall/checkout/checkoutDecoders';
import { fulfillmentColumns } from '../components/fulfillmentColumns';
import { FulfillmentStatus } from '../components/FulfillmentStatus';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { useSession } from '@/stores/userStore';
import { OrderQuickPanel } from '../components/OrderQuickPanel';
import { AfterSaleQuickPanel } from '../components/AfterSaleQuickPanel';
import { businessDetailPath, validBusinessKey } from '@/shared/components/BusinessDetailLink';
import { LIST_ACTION } from '@/shared/components/listActions';
import styles from '../fulfillment.module.css';
import { useState } from 'react';
import { ProFormTextArea, type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Result, Space, Popconfirm } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import { fulfillmentKeys, refundStatusEnum, statusTabItems } from '../constants';
import {
  getRefunds,
  getAfterSaleSummary,
  getAfterSaleStatusCounts,
  afterSaleStatusCountsFilter,
  getRefundableItems,
  rejectRefund,
  agreeAfterSale,
  receiveAfterSale,
  refuseAfterSale,
  refundAfterSale,
} from '../api/fulfillmentApi';
import type { AfterSalePageQuery, RefundRequest } from '../types';
export default function RefundRequestPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const menus = useSession((state) => state.menus);
  const [quick, setQuick] = useState<{ target: 'afterSale' | 'order'; row: RefundRequest }>();
  const detailPath = (target: 'afterSale' | 'order', row: RefundRequest) =>
    businessDetailPath(target, target === 'order' ? row.orderNo : row.refundNo, menus, can);
  const quickPath = quick && detailPath(quick.target, quick.row);
  const quickActions = {
    onClose: () => setQuick(undefined),
    onDetail: () => {
      if (!quickPath) return;
      setQuick(undefined);
      navigate(quickPath, { state: { businessOrigin: location.pathname } });
    },
  };
  const linkedOrder = params.get('orderNo');
  const invalid =
    linkedOrder !== null &&
    (!validBusinessKey('order', linkedOrder) || params.getAll('orderNo').length !== 1);
  const [saved, setSaved] = useAdminListState<AfterSalePageQuery>('query', {
    pageNum: 1,
    pageSize: 20,
    status: 'REQUESTED',
  });
  // 关联订单入口显示该订单所有售后状态，忽略上次访问的列表条件。
  const query: AfterSalePageQuery =
    linkedOrder !== null ? { orderNo: linkedOrder, pageNum: 1, pageSize: 20 } : saved;
  function setQuery(next: AfterSalePageQuery) {
    setSaved(next);
    if (linkedOrder !== null) setParams({}, { replace: true });
  }
  const scope = afterSaleStatusCountsFilter(query);
  const filter = { ...scope, status: query.status };
  const enabled = !invalid && can('trade:after-sale:list');
  const counts = useQuery({
    queryKey: fulfillmentKeys.afterSaleStatusCounts(scope),
    queryFn: () => getAfterSaleStatusCounts(scope),
    enabled,
  });
  const summary = useQuery({
    queryKey: [...fulfillmentKeys.all, 'after-sale-summary', filter],
    queryFn: () => getAfterSaleSummary(filter),
    enabled,
  });
  const refundable = useQuery({
    queryKey: fulfillmentKeys.refundableItems(query.orderNo),
    queryFn: () => getRefundableItems(query.orderNo!),
    enabled: enabled && !!query.orderNo && can('trade:after-sale:query'),
    gcTime: 0,
  });
  const [refusing, setRefusing] = useState<RefundRequest>();
  const [rejecting, setRejecting] = useState<RefundRequest>();
  const rows = useQuery({
    queryKey: fulfillmentKeys.refunds(query),
    queryFn: () => getRefunds(query),
    enabled,
  });
  const reject = useMutation({
    mutationFn: ({ no, reason }: { no: string; reason: string }) => rejectRefund(no, reason),
  });
  const operate = useMutation({
    mutationFn: async ({ no, kind }: { no: string; kind: 'agree' | 'receive' | 'refund' }) => {
      if (kind === 'agree') return { kind, result: await agreeAfterSale(no) };
      if (kind === 'receive') return { kind, result: await receiveAfterSale(no) };
      return { kind, result: await refundAfterSale(no) };
    },
  });
  const refuse = useMutation({
    mutationFn: ({ no, reason }: { no: string; reason: string }) => refuseAfterSale(no, reason),
  });
  async function act(no: string, kind: 'agree' | 'receive' | 'refund') {
    try {
      const value = await operate.mutateAsync({ no, kind });
      if (value.kind === 'refund' && 'status' in value.result) {
        if (value.result.status === 'SUCCESS')
          message.success(value.result.refundNo ? '渠道已确认退款成功' : '零现金售后已完成');
        else if (value.result.status === 'FAILED') message.error('退款失败，售后尚未完成');
        else message.info('退款已受理，等待渠道结果');
      } else message.success('操作已保存');
      await client.invalidateQueries({ queryKey: fulfillmentKeys.all });
    } catch (error) {
      message.error(String(error));
    }
  }
  const columns: ProColumns<RefundRequest>[] = [
    {
      title: '售后单号',
      width: 212,
      dataIndex: 'refundNo',
      order: 4,
      initialValue: query.refundNo,
      fieldProps: { maxLength: 40 },
      render: (_, row) => (
        <AdminEntityCell
          title={row.refundNo}
          description={row.requestedAt}
          multiline
          onDetail={
            detailPath('afterSale', row) ? () => setQuick({ target: 'afterSale', row }) : undefined
          }
        />
      ),
    },
    {
      title: '订单编号',
      width: 186,
      initialValue: query.orderNo,
      dataIndex: 'orderNo',
      order: 3,
      fieldProps: { maxLength: 40 },
      render: (_, row) => (
        <div>
          <AdminEntityCell
            title={row.orderNo}
            multiline
            onDetail={
              detailPath('order', row) ? () => setQuick({ target: 'order', row }) : undefined
            }
          />
          <div className={styles.secondary}>
            会员 <MemberQuickLink id={row.memberId} />
          </div>
        </div>
      ),
    },
    {
      title: '会员编号',
      dataIndex: 'memberId',
      order: 2,
      hideInTable: true,
      initialValue: query.memberId,
      fieldProps: { maxLength: 19 },
    },
    {
      title: '申请时间范围',
      dataIndex: 'requestedRange',
      order: 1,
      hideInTable: true,
      valueType: 'dateRange',
      initialValue: query.from && query.to ? [query.from, query.to] : undefined,
    },
    {
      title: '申请金额（元）',
      align: 'right',
      dataIndex: 'amount',
      search: false,
      width: 112,
      render: (_, row) => (
        <div>
          ¥ {row.amount}
          <div className={styles.secondary}>
            {row.quantity == null ? '数量未记录' : row.quantity + ' 件'}
          </div>
        </div>
      ),
    },
    {
      title: '申请原因',
      dataIndex: 'reason',
      width: 160,
      search: false,
      render: (_, row) => (
        <div className={styles.log}>
          {row.reason}
          {row.decisionReason && (
            <div className={styles.secondary}>处理原因 {row.decisionReason}</div>
          )}
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      search: false,
      width: 126,
      render: (_, row) => (
        <div>
          <FulfillmentStatus status={row.status} />
          <div className={styles.secondary}>{row.decidedAt}</div>
        </div>
      ),
    },
    {
      width: 154,
      title: '操作',
      valueType: 'option',
      render: (_, row) => [
        can('trade:after-sale:agree') && row.status === 'REQUESTED' && (
          <Popconfirm
            key="agree"
            title={'确认同意售后申请 ' + row.refundNo + '？'}
            description="同意后按售后类型进入退货或待退款流程。"
            onConfirm={() => act(row.refundNo, 'agree')}
          >
            <Button type="link" disabled={operate.isPending}>
              {LIST_ACTION.approveRequest}
            </Button>
          </Popconfirm>
        ),
        can('trade:after-sale:reject') && row.status === 'REQUESTED' && (
          <Button
            key="reject"
            type="link"
            disabled={reject.isPending}
            onClick={() => setRejecting(row)}
          >
            {LIST_ACTION.rejectRequest}
          </Button>
        ),
        can('trade:after-sale:receive') && row.status === 'RETURNED' && (
          <Popconfirm
            key="receive"
            title="确认已收到退货商品？"
            onConfirm={() => act(row.refundNo, 'receive')}
          >
            <Button type="link" disabled={operate.isPending}>
              {LIST_ACTION.confirmReceipt}
            </Button>
          </Popconfirm>
        ),
        can('trade:after-sale:refuse') && row.status === 'RETURNED' && (
          <Button key="refuse" type="link" onClick={() => setRefusing(row)}>
            {LIST_ACTION.rejectReturn}
          </Button>
        ),
        can('trade:after-sale:refund') &&
          (row.status === 'WAIT_REFUND' || row.status === 'REFUNDING') && (
            <Popconfirm
              key="refund"
              title={
                row.status === 'REFUNDING'
                  ? '核验原支付渠道退款结果？'
                  : '确认按原支付交易退款 ¥' + row.amount + '？'
              }
              onConfirm={() => act(row.refundNo, 'refund')}
            >
              <Button type="link" disabled={operate.isPending}>
                {row.status === 'REFUNDING' ? '核验退款' : '确认退款'}
              </Button>
            </Popconfirm>
          ),
      ],
    },
  ];
  if (!can('trade:after-sale:list')) return <Result status="403" title="无商品售后列表权限" />;
  if (invalid) return <Result status="404" title="关联订单号无效" />;
  return (
    <AdminListPage title="售后管理">
      <div className={styles.stack}>
        {counts.isError && (
          <Alert
            type="warning"
            title="售后状态计数暂不可用，列表仍可查询"
            action={<Button onClick={() => void counts.refetch()}>重试</Button>}
          />
        )}
        {summary.isError ? (
          <Alert
            type="error"
            title="售后汇总读取失败"
            action={<Button onClick={() => void summary.refetch()}>重试</Button>}
          />
        ) : (
          <Space wrap size="large" className={styles.summary}>
            <span>申请数 {summary.data?.requestCount ?? '—'} 笔</span>
            <span>申请金额 ¥{summary.data?.requestAmount ?? '—'}</span>
            <span>已退款 {summary.data?.refundedCount ?? '—'} 笔</span>
            <span>退款金额 ¥{summary.data?.refundedAmount ?? '—'}</span>
          </Space>
        )}
        {refundable.isError && (
          <Alert
            type="error"
            title="售后额度读取失败"
            action={<Button onClick={() => void refundable.refetch()}>重试</Button>}
          />
        )}
        {!!refundable.data?.length && can('trade:after-sale:query') && (
          <details>
            <summary>查看订单可售后商品</summary>
            {refundable.data.map((item) => (
              <div key={item.orderItemId}>
                订单项 {item.orderItemId} · 已退 {item.refundedQuantity ?? '—'} 件 · 可申请{' '}
                {item.refundableQuantity} 件 · 可退 ¥{item.refundableAmount}
              </div>
            ))}
          </details>
        )}
        <div className={styles.orderList}>
          <AdminProTable<RefundRequest>
            scroll={{ x: '100%' }}
            statusTabs={{
              activeKey: query.status ?? 'all',
              items: statusTabItems(refundStatusEnum, counts.isSuccess ? counts.data : undefined),
              onChange: (key) =>
                setQuery({ ...query, status: key === 'all' ? undefined : key, pageNum: 1 }),
            }}
            loadError={
              rows.isError
                ? {
                    title: '售后加载失败',
                    description: String(rows.error),
                    retry: () => rows.refetch(),
                  }
                : undefined
            }
            knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
            key={JSON.stringify(scope)}
            rowKey="refundNo"
            columns={fulfillmentColumns(columns)}
            dataSource={rows.data?.records ?? []}
            loading={rows.isFetching}
            workspaceColumns={{}}
            options={{ reload: false }}
            search={{
              defaultCollapsed: false,
              span: { xs: 24, sm: 12, md: 12, lg: 8, xl: 6, xxl: 6 },
            }}
            toolBarRender={() => [
              <Button
                key="refresh"
                loading={rows.isFetching}
                onClick={() => void client.invalidateQueries({ queryKey: fulfillmentKeys.all })}
              >
                刷新
              </Button>,
            ]}
            dateFormatter="string"
            onSubmit={(values) => {
              const memberId = typeof values.memberId === 'string' ? values.memberId.trim() : '';
              try {
                if (memberId) positiveId(memberId);
              } catch {
                message.error('会员编号不合法');
                return;
              }
              const range = values.requestedRange;
              setQuery({
                refundNo:
                  typeof values.refundNo === 'string'
                    ? values.refundNo.trim() || undefined
                    : undefined,
                orderNo:
                  typeof values.orderNo === 'string'
                    ? values.orderNo.trim() || undefined
                    : undefined,
                memberId: memberId || undefined,
                from:
                  Array.isArray(range) && range.length === 2
                    ? String(range[0]).slice(0, 10)
                    : undefined,
                to:
                  Array.isArray(range) && range.length === 2
                    ? String(range[1]).slice(0, 10)
                    : undefined,
                status: query.status,
                pageNum: 1,
                pageSize: query.pageSize,
              });
            }}
            onReset={() => setQuery({ pageNum: 1, pageSize: query.pageSize })}
            pagination={{
              current: query.pageNum,
              pageSize: query.pageSize,
              total: rows.data?.total ?? 0,
              showSizeChanger: true,
              pageSizeOptions: [20, 50, 100],
              onChange: (pageNum, pageSize) => setQuery({ ...query, pageNum, pageSize }),
            }}
          />
        </div>
      </div>
      {quick &&
        quickPath &&
        (quick.target === 'order' ? (
          <OrderQuickPanel
            key={quick.row.orderNo}
            order={{ orderNo: quick.row.orderNo }}
            {...quickActions}
          />
        ) : (
          <AfterSaleQuickPanel key={quick.row.refundNo} sale={quick.row} {...quickActions} />
        ))}
      {refusing && (
        <AdminModalForm<{ reason: string }>
          title="拒收退货"
          open
          onOpenChange={(open) => {
            if (!open) setRefusing(undefined);
          }}
          modalProps={{ destroyOnHidden: true }}
          onFinish={async (values) => {
            try {
              await refuse.mutateAsync({ no: refusing.refundNo, reason: values.reason });
              message.success('已拒收');
              setRefusing(undefined);
              await client.invalidateQueries({ queryKey: fulfillmentKeys.all });
              return true;
            } catch (error) {
              message.error(String(error));
              return false;
            }
          }}
          submitter={{ submitButtonProps: { loading: refuse.isPending } }}
        >
          <ProFormTextArea
            name="reason"
            label="拒收原因"
            rules={[{ required: true, whitespace: true }]}
            fieldProps={{ maxLength: 500 }}
          />
        </AdminModalForm>
      )}
      {rejecting && (
        <AdminModalForm<{ reason: string }>
          key={rejecting.refundNo}
          title="驳回商品售后"
          description="请先核验申请。驳回会解除发货阻止；不会执行退款。相同原因重复提交返回原审核记录。"
          open
          onOpenChange={(open) => {
            if (!open) setRejecting(undefined);
          }}
          loading={reject.isPending}
          modalProps={{
            destroyOnHidden: true,
            maskClosable: !reject.isPending,
            closable: !reject.isPending,
            keyboard: !reject.isPending,
          }}
          onFinish={async (values) => {
            try {
              await reject.mutateAsync({ no: rejecting.refundNo, reason: values.reason });
              message.success('申请已驳回');
              setRejecting(undefined);
            } catch (error) {
              message.error(String(error));
              return false;
            }
            try {
              await client.invalidateQueries(
                { queryKey: fulfillmentKeys.all },
                { throwOnError: true },
              );
            } catch (error) {
              message.warning(`驳回已保存，刷新失败：${String(error)}`);
            }
            return true;
          }}
        >
          <ProFormTextArea
            name="reason"
            label="驳回原因"
            rules={[{ required: true, whitespace: true }]}
            fieldProps={{ maxLength: 500, showCount: true }}
          />
        </AdminModalForm>
      )}
    </AdminListPage>
  );
}
