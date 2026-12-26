import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { useSession } from '@/stores/userStore';
import { getMemberBriefs } from '@/modules/member/account/api/memberApi';
import { memberKeys } from '@/modules/member/account/types';
import { businessDetailPath } from '@/shared/components/BusinessDetailLink';
import { LIST_ACTION } from '@/shared/components/listActions';
import styles from '../fulfillment.module.css';
import { useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { ProFormText, ProFormTextArea, type ProColumns } from '@ant-design/pro-components';
import {
  Alert,
  App,
  Button,
  Card,
  Descriptions,
  Result,
  Space,
  Spin,
  Form,
  AutoComplete,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { OrderQuickPanel } from '../components/OrderQuickPanel';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import { fenToYuan, yuanToFen } from '@/shared/money';
import { getExpressOptions } from '../../delivery/api/deliveryApi';
import { checkoutStatusEnum } from '../../../mall/checkout/constants';
import { checkoutKeys } from '../../../mall/checkout/hooks/checkoutKeys';
import { canShip, fulfillmentKeys } from '../constants';
import {
  getOrders,
  getOrderStatistics,
  orderStatisticsFilter,
  getOrderStatusCounts,
  orderStatusCountsFilter,
  getOrderWorkload,
  shipOrder,
  adjustOrderPrice,
  adjustOrderAddress,
} from '../api/fulfillmentApi';
import type { OrderAddressRequest, OrderSummary, PageQuery, ShipmentRequest } from '../types';
export function normalizeOrderPrice(value: string) {
  const fen = yuanToFen(value);
  if (fen < 1 || fen > 100000000) throw Error('请输入0.01至1000000.00元');
  return fenToYuan(fen);
}

type Operation = { kind: 'ship'; orderNo: string; requestNo: string };
export default function OrderFulfillmentPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const menus = useSession((state) => state.menus);
  const [trackingState, setTrackingState] = useAdminListState<{ anchor: string; value?: string }>(
    'tracking-filter',
    { anchor: '' },
  );
  const status = params.get('status');
  const orderNo = params.get('orderNo') ?? '';
  const memberId = params.get('memberId') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const validRange =
    /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to;
  const pageNum = Number(params.get('pageNum'));
  const pageSize = Number(params.get('pageSize'));
  const anchor = JSON.stringify([
    orderNo || '',
    memberId || '',
    validRange ? from : '',
    validRange ? to : '',
  ]);
  const query: PageQuery = {
    trackingNo: trackingState.anchor === anchor ? trackingState.value : undefined,
    orderNo: orderNo.length <= 40 ? orderNo || undefined : undefined,
    memberId:
      /^[1-9]\d{0,18}$/.test(memberId) && BigInt(memberId) <= 9223372036854775807n
        ? memberId
        : undefined,
    from: validRange ? from : undefined,
    to: validRange ? to : undefined,
    status: status && Object.hasOwn(checkoutStatusEnum, status) ? status : undefined,
    pageNum: Number.isSafeInteger(pageNum) && pageNum >= 1 && pageNum <= 1000000 ? pageNum : 1,
    pageSize: [20, 50, 100].includes(pageSize) ? pageSize : 20,
  };
  function setQuery(value: PageQuery) {
    const next = new URLSearchParams();
    if (value.orderNo) next.set('orderNo', value.orderNo);
    if (value.memberId) next.set('memberId', value.memberId);
    if (value.from && value.to) {
      next.set('from', value.from);
      next.set('to', value.to);
    }
    if (value.status) next.set('status', value.status);
    if (value.pageNum !== 1) next.set('pageNum', String(value.pageNum));
    if (value.pageSize !== 20) next.set('pageSize', String(value.pageSize));
    setTrackingState({
      anchor: JSON.stringify([
        value.orderNo || '',
        value.memberId || '',
        value.from || '',
        value.to || '',
      ]),
      value: value.trackingNo?.trim() || undefined,
    });
    setSelected([]);
    setParams(next, { replace: true });
  }
  const [operation, setOperation] = useState<Operation>();
  const [quickOrder, setQuickOrder] = useState<OrderSummary>();
  const [selected, setSelected] = useState<string[]>([]);
  const [shipQueue, setShipQueue] = useState<string[]>([]);
  const [priceOrder, setPriceOrder] = useState<OrderSummary>();
  const [addressOrder, setAddressOrder] = useState<OrderSummary>();
  const rows = useQuery({
    queryKey: fulfillmentKeys.orders(query),
    queryFn: () => getOrders(query),
    enabled: can('trade:fulfillment:list'),
  });
  const memberIds = [...new Set((rows.data?.records ?? []).map((row) => row.memberId))].sort();
  const members = useQuery({
    queryKey: memberKeys.briefs(memberIds),
    queryFn: () => getMemberBriefs(memberIds),
    enabled:
      can('trade:fulfillment:list') &&
      can('member:user:query') &&
      rows.isSuccess &&
      memberIds.length > 0,
  });
  const countsFilter = orderStatusCountsFilter(query);
  const counts = useQuery({
    queryKey: fulfillmentKeys.orderStatusCounts(countsFilter),
    queryFn: () => getOrderStatusCounts(countsFilter),
    enabled: can('trade:fulfillment:list'),
  });
  const countLabel = (state: string) =>
    counts.isSuccess
      ? state === 'all'
        ? counts.data.total
        : (counts.data.counts[state] ?? 0)
      : '—';
  const selectedEligible = (rows.data?.records ?? []).filter(
    (row) => selected.includes(row.orderNo) && canShip(row),
  );
  function startShipmentQueue() {
    if (
      !can('trade:fulfillment:ship') ||
      operation ||
      selectedEligible.length === 0 ||
      rows.isFetching
    )
      return;
    const [first, ...remaining] = selectedEligible.map((row) => row.orderNo);
    setShipQueue(remaining);
    setOperation({ kind: 'ship', orderNo: first, requestNo: crypto.randomUUID() });
  }
  const statisticsFilter = orderStatisticsFilter(query);
  const canSeeStatistics = can('trade:fulfillment:list') && can('trade:order:summary');
  const statistics = useQuery({
    queryKey: fulfillmentKeys.orderStatistics(statisticsFilter),
    queryFn: () => getOrderStatistics(statisticsFilter),
    enabled: canSeeStatistics,
  });
  const canSeeWorkload =
    can('trade:fulfillment:list') && can('trade:after-sale:list') && can('trade:brokerage:list');
  const workload = useQuery({
    queryKey: fulfillmentKeys.orderWorkload,
    queryFn: getOrderWorkload,
    enabled: canSeeWorkload,
  });
  const carriers = useQuery({
    queryKey: ['delivery', 'expresses', 'shipment-options'],
    queryFn: getExpressOptions,
    enabled: !!operation && can('trade:delivery-express:query'),
  });
  const ship = useMutation({
    mutationFn: ({ no, data }: { no: string; data: ShipmentRequest }) => shipOrder(no, data),
  });
  const adjustPrice = useMutation({
    mutationFn: ({ no, totalAmount }: { no: string; totalAmount: string }) =>
      adjustOrderPrice(no, totalAmount),
  });
  const adjustAddress = useMutation({
    mutationFn: ({ no, data }: { no: string; data: OrderAddressRequest }) =>
      adjustOrderAddress(no, data),
  });
  async function refresh() {
    try {
      await Promise.all([
        client.invalidateQueries({ queryKey: fulfillmentKeys.all }, { throwOnError: true }),
        client.invalidateQueries({ queryKey: checkoutKeys.all }, { throwOnError: true }),
      ]);
    } catch (error) {
      message.warning(`操作已保存，但刷新失败，请刷新核验：${String(error)}`);
    }
  }
  const columns: ProColumns<OrderSummary>[] = [
    {
      title: '订单编号',
      dataIndex: 'orderNo',
      order: 5,
      width: 212,
      initialValue: query.orderNo,
      fieldProps: { maxLength: 40 },
      render: (_, row) => (
        <AdminEntityCell
          title={row.orderNo}
          description={row.createTime}
          multiline
          onDetail={can('trade:fulfillment:query') ? () => setQuickOrder(row) : undefined}
        />
      ),
    },
    {
      title: '会员编号',
      dataIndex: 'memberId',
      order: 4,
      width: 164,
      initialValue: query.memberId,
      fieldProps: { maxLength: 19 },
      render: (_, row) => {
        const brief = can('member:user:query')
          ? members.data?.find((item) => item.id === row.memberId)
          : undefined;
        const to = businessDetailPath('member', row.memberId, menus, can);
        return (
          <AdminEntityCell
            title={brief?.nickname || row.memberId}
            description={brief?.nickname ? row.memberId : undefined}
            image={brief ? brief.avatar : undefined}
            compact
            avatar
            multiline
            onDetail={
              to ? () => navigate(to, { state: { businessOrigin: location.pathname } }) : undefined
            }
          />
        );
      },
    },
    {
      title: '下单时间范围',
      dataIndex: 'createRange',
      order: 3,
      hideInTable: true,
      valueType: 'dateRange',
      initialValue: query.from && query.to ? [query.from, query.to] : undefined,
    },
    {
      title: '应付金额（元）',
      dataIndex: 'totalAmount',
      search: false,
      align: 'right',
      width: 112,
      renderText: (value) => '¥ ' + value,
    },
    {
      title: '状态',
      dataIndex: 'status',
      search: false,
      width: 126,
      render: (_, row) => (
        <Space orientation="vertical" size={3}>
          <AdminStateTag
            tone={
              row.status === 'COMPLETED'
                ? 'success'
                : row.status === 'PAID' || row.status === 'PENDING_PAYMENT'
                  ? 'warning'
                  : row.status === 'CLOSED'
                    ? 'default'
                    : 'processing'
            }
          >
            {checkoutStatusEnum[row.status].text}
          </AdminStateTag>
          <span className={styles.statusNote}>
            {row.inventoryConfirmed ? '库存已确认' : '库存未确认'}
          </span>
          {row.activeRefund && <AdminStateTag tone="error">售后处理中</AdminStateTag>}
        </Space>
      ),
    },
    {
      title: '库存确认',
      key: 'inventoryConfirmed',
      width: 96,
      search: false,
      renderText: (_, row) => (row.inventoryConfirmed ? '完成' : '未完成'),
    },
    {
      title: '待处理退款',
      key: 'activeRefund',
      width: 112,
      search: false,
      renderText: (_, row) => (row.activeRefund ? '有（禁止发货）' : '无'),
    },
    {
      title: '运单号',
      dataIndex: 'trackingNo',
      order: 2,
      width: 128,
      initialValue: query.trackingNo,
      fieldProps: { maxLength: 100 },
      ellipsis: true,
    },
    { title: '创建时间', dataIndex: 'createTime', search: false, width: 156 },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      width: 190,
      render: (_, row) => [
        can('trade:fulfillment:ship') && canShip(row) && (
          <Button
            key="ship"
            type="link"
            onClick={() =>
              setOperation({ kind: 'ship', orderNo: row.orderNo, requestNo: crypto.randomUUID() })
            }
          >
            {LIST_ACTION.ship}
          </Button>
        ),
        can('trade:order:update') && row.status === 'PENDING_PAYMENT' && (
          <Button key="price" type="link" onClick={() => setPriceOrder(row)}>
            {LIST_ACTION.adjustPrice}
          </Button>
        ),
        can('trade:order:update') &&
          (row.status === 'PENDING_PAYMENT' || row.status === 'PAID') && (
            <Button key="address" type="link" onClick={() => setAddressOrder(row)}>
              {LIST_ACTION.changeAddress}
            </Button>
          ),
      ],
    },
  ];
  if (!can('trade:fulfillment:list')) return <Result status="403" title="无订单列表权限" />;
  return (
    <AdminListPage title="订单管理">
      <Space orientation="vertical" size="middle" className={styles.stack}>
        <Alert
          title="发货前需支付及库存确认完成。待处理退款申请会阻止发货；申请不代表已退款。"
          type="info"
          showIcon
        />
        {counts.isError && (
          <Alert
            type="warning"
            title="订单状态计数暂不可用，列表仍可查询"
            action={<Button onClick={() => counts.refetch()}>重试</Button>}
          />
        )}
        {can('member:user:query') && members.isError && (
          <Alert
            type="warning"
            title="会员摘要读取失败，暂显示会员编号"
            action={<Button onClick={() => members.refetch()}>重试</Button>}
          />
        )}
        {canSeeWorkload &&
          (workload.isError ? (
            <Alert
              type="error"
              title="交易待办读取失败"
              action={<Button onClick={() => void workload.refetch()}>重试</Button>}
            />
          ) : (
            <Card size="small" title="交易待办（全局）" className={styles.compactSummary}>
              <Spin spinning={workload.isFetching}>
                <Descriptions
                  size="small"
                  column={{ xs: 2, sm: 2, md: 4 }}
                  items={[
                    { key: 'ship', label: '待发货', children: workload.data?.shipments ?? '—' },
                    { key: 'pickup', label: '待自提', children: workload.data?.pickups ?? '—' },
                    {
                      key: 'after',
                      label: '售后待审核',
                      children: workload.data?.afterSales ?? '—',
                    },
                    {
                      key: 'withdrawal',
                      label: '提现待审核',
                      children: workload.data?.withdrawals ?? '—',
                    },
                  ]}
                />
              </Spin>
            </Card>
          ))}
        {canSeeStatistics && (
          <Card
            size="small"
            className={styles.compactSummary}
            title={
              Object.keys(statisticsFilter).length
                ? '当前筛选订单汇总（含所有符合条件的订单）'
                : '全部订单汇总'
            }
          >
            <Spin spinning={statistics.isFetching}>
              {statistics.isError ? (
                <Alert
                  type="error"
                  title="订单汇总读取失败"
                  action={<Button onClick={() => void statistics.refetch()}>重试</Button>}
                />
              ) : (
                <Descriptions
                  size="small"
                  column={{ xs: 2, md: 4 }}
                  items={[
                    {
                      key: 'orders',
                      label: '订单数',
                      children: statistics.data?.orderCount ?? '—',
                    },
                    {
                      key: 'pay',
                      label: '订单应付（元）',
                      children: statistics.data?.orderPayPrice ?? '—',
                    },
                    {
                      key: 'refunds',
                      label: '成功支付退款笔数',
                      children: statistics.data?.afterSaleCount ?? '—',
                    },
                    {
                      key: 'refund',
                      label: '成功支付退款（元）',
                      children: statistics.data?.afterSalePrice ?? '—',
                    },
                  ]}
                />
              )}
            </Spin>
          </Card>
        )}
        <div
          className={
            quickOrder && can('trade:fulfillment:query') ? styles.orderWorkspace : styles.orderList
          }
        >
          <AdminProTable<OrderSummary>
            knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
            statusTabs={{
              activeKey: query.status ?? 'all',
              items: [
                { key: 'all', label: `全部（${countLabel('all')}）` },
                ...Object.entries(checkoutStatusEnum).map(([key, value]) => ({
                  key,
                  label: `${value.text}（${countLabel(key)}）`,
                })),
              ],
              onChange: (key) =>
                setQuery({ ...query, status: key === 'all' ? undefined : key, pageNum: 1 }),
            }}
            rowKey="orderNo"
            columns={columns}
            dataSource={rows.data?.records ?? []}
            loading={rows.isFetching}
            rowSelection={
              can('trade:fulfillment:ship')
                ? {
                    selectedRowKeys: selectedEligible.map((row) => row.orderNo),
                    onChange: (keys) => setSelected(keys.map(String)),
                    getCheckboxProps: (row) => ({ disabled: !canShip(row) || !!operation }),
                  }
                : false
            }
            tableAlertOptionRender={() => (
              <Space wrap>
                <Button
                  size="small"
                  type="primary"
                  disabled={!selectedEligible.length || !!operation || rows.isFetching}
                  onClick={startShipmentQueue}
                >
                  逐单登记发货（{selectedEligible.length}）
                </Button>
                <Button size="small" type="link" onClick={() => setSelected([])}>
                  取消选择
                </Button>
              </Space>
            )}
            loadError={
              rows.isError
                ? {
                    title: '订单加载失败',
                    description: String(rows.error),
                    retry: () => rows.refetch(),
                  }
                : undefined
            }
            workspaceColumns={{
              defaultHidden: ['inventoryConfirmed', 'activeRefund', 'createTime'],
            }}
            options={{ reload: false }}
            search={{ span: { xs: 24, sm: 12, md: 12, lg: 8, xl: 6, xxl: 6 } }}
            toolBarRender={() => [
              <Button
                key="refresh"
                loading={rows.isFetching}
                onClick={() => {
                  void rows.refetch();
                  void counts.refetch();
                  if (can('member:user:query') && memberIds.length) void members.refetch();
                  if (canSeeStatistics) void statistics.refetch();
                  if (canSeeWorkload) void workload.refetch();
                }}
              >
                刷新
              </Button>,
            ]}
            dateFormatter="string"
            onSubmit={(values) => {
              const selectedMember =
                typeof values.memberId === 'string' ? values.memberId.trim() : '';
              if (
                selectedMember &&
                (!/^[1-9]\d{0,18}$/.test(selectedMember) ||
                  BigInt(selectedMember) > 9223372036854775807n)
              ) {
                message.error('会员编号不合法');
                return;
              }
              setQuery({
                memberId: selectedMember || undefined,
                from: Array.isArray(values.createRange)
                  ? String(values.createRange[0]).slice(0, 10)
                  : undefined,
                to: Array.isArray(values.createRange)
                  ? String(values.createRange[1]).slice(0, 10)
                  : undefined,
                orderNo: typeof values.orderNo === 'string' ? values.orderNo.trim() : undefined,
                trackingNo:
                  typeof values.trackingNo === 'string' ? values.trackingNo.trim() : undefined,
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
          {quickOrder && can('trade:fulfillment:query') && (
            <OrderQuickPanel
              key={quickOrder.orderNo}
              order={quickOrder}
              onClose={() => setQuickOrder(undefined)}
              onDetail={() =>
                navigate('/trade/order/detail?orderNo=' + encodeURIComponent(quickOrder.orderNo), {
                  state: { returnSearch: location.search },
                })
              }
              onShip={(orderNo) =>
                setOperation({ kind: 'ship', orderNo, requestNo: crypto.randomUUID() })
              }
            />
          )}
        </div>
      </Space>
      {operation?.kind === 'ship' && (
        <AdminModalForm<Omit<ShipmentRequest, 'requestNo'>>
          key={operation.requestNo}
          title={shipQueue.length ? `登记发货 · 剩余 ${shipQueue.length + 1} 单` : '登记发货'}
          description={`当前订单：${operation.orderNo}。每笔订单必须单独确认物流，不会自动提交下一笔。物流不可改写；若请求失败请先核验结果。`}
          open
          onOpenChange={(open) => {
            if (!open) {
              setOperation(undefined);
              setShipQueue([]);
            }
          }}
          modalProps={{
            destroyOnHidden: true,
            maskClosable: !ship.isPending,
            closable: !ship.isPending,
            keyboard: !ship.isPending,
          }}
          loading={ship.isPending}
          onFinish={async (values) => {
            if (!can('trade:fulfillment:ship') || ship.isPending) return false;
            try {
              await ship.mutateAsync({
                no: operation.orderNo,
                data: {
                  ...values,
                  carrierCode: values.carrierCode.trim(),
                  requestNo: operation.requestNo,
                },
              });
              message.success('发货已登记');
              setSelected((keys) => keys.filter((key) => key !== operation.orderNo));
              await refresh();
              const [next, ...remaining] = shipQueue;
              if (next && can('trade:fulfillment:ship')) {
                setShipQueue(remaining);
                setOperation({ kind: 'ship', orderNo: next, requestNo: crypto.randomUUID() });
                // Change the modal key instead of auto-closing the next independently confirmed order.
                return false;
              }
              setShipQueue([]);
              setOperation(undefined);
              return true;
            } catch (error) {
              message.error(String(error));
              return false;
            }
          }}
        >
          {can('trade:delivery-express:query') && carriers.isError && (
            <Alert
              type="warning"
              title="快递公司读取失败，可输入承运商编码"
              action={<Button onClick={() => carriers.refetch()}>重试</Button>}
            />
          )}
          <Form.Item
            name="carrierCode"
            label="承运商编码"
            rules={[{ required: true, whitespace: true, max: 40 }]}
          >
            <AutoComplete
              options={
                carriers.data?.map((row) => ({
                  label: row.name + '（' + row.code + '）',
                  value: row.code,
                })) ?? []
              }
              filterOption={(input, option) =>
                String(option?.label ?? '')
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
              maxLength={40}
              placeholder="选择快递公司或输入编码"
            />
          </Form.Item>
          <ProFormText
            name="trackingNo"
            label="运单编号"
            rules={[{ required: true, whitespace: true }]}
            fieldProps={{ maxLength: 100 }}
          />
          <ProFormText
            name="recipientName"
            label="历史订单补填收件人（新订单使用下单快照）"
            rules={[{ whitespace: true }]}
            fieldProps={{ maxLength: 100 }}
          />
          <ProFormText
            name="phone"
            label="联系电话"
            rules={[{ pattern: /^[+0-9() -]{5,32}$/, message: '请输入合法联系电话' }]}
            fieldProps={{ maxLength: 32 }}
          />
          <ProFormTextArea
            name="address"
            label="详细地址"
            rules={[{ whitespace: true }]}
            fieldProps={{ maxLength: 500, showCount: true }}
          />
        </AdminModalForm>
      )}
      {priceOrder && (
        <AdminModalForm<{ totalAmount: string }>
          open
          title={`订单 ${priceOrder.orderNo} 改价`}
          description="仅待支付订单可调价；新金额会按原行实付比例重分摊并写入操作日志。"
          initialValues={{ totalAmount: priceOrder.totalAmount }}
          modalProps={{ destroyOnHidden: true, maskClosable: !adjustPrice.isPending }}
          submitter={{ submitButtonProps: { loading: adjustPrice.isPending } }}
          onOpenChange={(open) => {
            if (!open) setPriceOrder(undefined);
          }}
          onFinish={async (values) => {
            try {
              const ok = await adjustPrice.mutateAsync({
                no: priceOrder.orderNo,
                totalAmount: normalizeOrderPrice(values.totalAmount),
              });
              if (!ok) throw new Error('调价未确认，请刷新订单');
              message.success('已调价');
              setPriceOrder(undefined);
              await refresh();
              return true;
            } catch (error) {
              message.error(String(error));
              return false;
            }
          }}
        >
          <ProFormText
            name="totalAmount"
            label="新应付金额（元）"
            rules={[
              { required: true },
              {
                validator: async (_, value: string) => {
                  normalizeOrderPrice(value);
                },
              },
            ]}
          />
        </AdminModalForm>
      )}
      {addressOrder && (
        <AdminModalForm<OrderAddressRequest>
          open
          title={`订单 ${addressOrder.orderNo} 改址`}
          description="仅未发货快递单可改址；运费不会随新地址重算。"
          modalProps={{ destroyOnHidden: true, maskClosable: !adjustAddress.isPending }}
          submitter={{ submitButtonProps: { loading: adjustAddress.isPending } }}
          onOpenChange={(open) => {
            if (!open) setAddressOrder(undefined);
          }}
          onFinish={async (values) => {
            try {
              const ok = await adjustAddress.mutateAsync({
                no: addressOrder.orderNo,
                data: values,
              });
              if (!ok) throw new Error('改址未确认，请刷新订单');
              message.success('已修改收货地址');
              setAddressOrder(undefined);
              await refresh();
              return true;
            } catch (error) {
              message.error(String(error));
              return false;
            }
          }}
        >
          <ProFormText name="receiverName" label="收件人" rules={[{ required: true, max: 100 }]} />
          <ProFormText
            name="receiverMobile"
            label="收件电话"
            rules={[{ required: true, pattern: /^[+0-9() -]{5,32}$/ }]}
          />
          <ProFormText name="receiverAreaId" label="收件地区编号" rules={[{ required: true }]} />
          <ProFormText
            name="receiverDetailAddress"
            label="详细地址"
            rules={[{ required: true, max: 500 }]}
          />
        </AdminModalForm>
      )}
    </AdminListPage>
  );
}
