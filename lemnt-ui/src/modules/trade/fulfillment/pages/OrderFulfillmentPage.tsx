import { MemberQuickLink } from '@/modules/member/account/components/MemberQuickLink';
import { fulfillmentColumns } from '../components/fulfillmentColumns';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { useAdminListState, useListContextScope } from '@/shared/hooks/useAdminListState';
import { getMemberBriefs } from '@/modules/member/account/api/memberApi';
import { memberKeys } from '@/modules/member/account/types';
import { LIST_ACTION } from '@/shared/components/listActions';
import styles from '../fulfillment.module.css';
import { useRef, useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  ProFormText,
  ProFormTextArea,
  type ProColumns,
  type ProFormInstance,
} from '@ant-design/pro-components';
import { Alert, App, Button, Result, Space, Form, AutoComplete } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { OrderStatus } from '../components/FulfillmentStatus';
import { OrderQuickPanel } from '../components/OrderQuickPanel';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import { fenToYuan, yuanToFen } from '@/shared/money';
import { getExpressOptions } from '../../delivery/api/deliveryApi';
import { checkoutKeys } from '../../../mall/checkout/hooks/checkoutKeys';
import { canShip, fulfillmentKeys, orderTabs, statusTabItems } from '../constants';
import {
  getOrders,
  getOrderStatistics,
  orderStatisticsFilter,
  getOrderStatusCounts,
  orderStatusCountsFilter,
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

type ShipmentTarget = Pick<OrderSummary, 'orderNo' | 'deliveryType'>;
type Operation = ShipmentTarget & { requestNo: string };
export default function OrderFulfillmentPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [trackingState, setTrackingState] = useAdminListState<{ anchor: string; value?: string }>(
    'tracking-filter',
    { anchor: '' },
  );
  const canSearchContacts = can('trade:fulfillment:query');
  const scope = useListContextScope('order-contact');
  const [contact, setContact] = useState<{
    scope: typeof scope;
    anchor: string;
    key: string;
    name?: string;
    phone?: string;
  }>();
  const searchForm = useRef<ProFormInstance | undefined>(undefined);
  if (contact && (!canSearchContacts || contact.scope !== scope)) setContact(undefined);
  const delivery = params.get('deliveryType');
  const deliveryType = delivery === '1' ? 1 : delivery === '2' ? 2 : undefined;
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
    deliveryType ?? '',
  ]);
  // 原文只留在当前页面内存，不放入地址、历史列表上下文或查询缓存键。
  const activeContact =
    canSearchContacts && contact && contact.scope === scope && contact.anchor === anchor
      ? contact
      : undefined;
  const cacheFilter = <T extends object>(value: T) => ({
    ...value,
    receiverName: undefined,
    receiverMobile: undefined,
    contactKey: activeContact?.key,
  });
  const query: PageQuery = {
    deliveryType,
    receiverName: activeContact?.name,
    receiverMobile: activeContact?.phone,
    trackingNo: trackingState.anchor === anchor ? trackingState.value : undefined,
    orderNo: orderNo.length <= 40 ? orderNo || undefined : undefined,
    memberId:
      /^[1-9]\d{0,18}$/.test(memberId) && BigInt(memberId) <= 9223372036854775807n
        ? memberId
        : undefined,
    from: validRange ? from : undefined,
    to: validRange ? to : undefined,
    status: status && Object.hasOwn(orderTabs, status) ? status : undefined,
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
    if (value.deliveryType) next.set('deliveryType', String(value.deliveryType));
    if (value.status) next.set('status', value.status);
    if (value.pageNum !== 1) next.set('pageNum', String(value.pageNum));
    if (value.pageSize !== 20) next.set('pageSize', String(value.pageSize));
    const nextAnchor = JSON.stringify([
      value.orderNo || '',
      value.memberId || '',
      value.from || '',
      value.to || '',
      value.deliveryType ?? '',
    ]);
    const name = canSearchContacts ? value.receiverName?.trim() || undefined : undefined;
    const phone = canSearchContacts ? value.receiverMobile?.trim() || undefined : undefined;
    setContact(
      name || phone
        ? {
            scope,
            anchor: nextAnchor,
            name,
            phone,
            key:
              activeContact && activeContact.name === name && activeContact.phone === phone
                ? activeContact.key
                : crypto.randomUUID(),
          }
        : undefined,
    );
    setTrackingState({ anchor: nextAnchor, value: value.trackingNo?.trim() || undefined });
    setSelected([]);
    setParams(next, { replace: true });
  }
  const [operation, setOperation] = useState<Operation>();
  const [quickOrder, setQuickOrder] = useState<OrderSummary>();
  const [selected, setSelected] = useState<string[]>([]);
  const [shipQueue, setShipQueue] = useState<ShipmentTarget[]>([]);
  function beginShipment({ orderNo, deliveryType }: ShipmentTarget) {
    setOperation({ orderNo, deliveryType, requestNo: crypto.randomUUID() });
  }
  const [priceOrder, setPriceOrder] = useState<OrderSummary>();
  const [addressOrder, setAddressOrder] = useState<OrderSummary>();
  const rows = useQuery({
    queryKey: fulfillmentKeys.orders(cacheFilter(query)),
    gcTime: activeContact ? 0 : undefined,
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
    queryKey: fulfillmentKeys.orderStatusCounts(cacheFilter(countsFilter)),
    gcTime: activeContact ? 0 : undefined,
    queryFn: () => getOrderStatusCounts(countsFilter),
    enabled: can('trade:fulfillment:list'),
  });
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
    const [first, ...remaining] = selectedEligible;
    setShipQueue(remaining);
    beginShipment(first);
  }
  const statisticsFilter = orderStatisticsFilter(query);
  const canSeeStatistics = can('trade:fulfillment:list') && can('trade:order:summary');
  const statistics = useQuery({
    queryKey: fulfillmentKeys.orderStatistics(cacheFilter(statisticsFilter)),
    gcTime: activeContact ? 0 : undefined,
    queryFn: () => getOrderStatistics(statisticsFilter),
    enabled: canSeeStatistics,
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
        return <MemberQuickLink id={row.memberId} brief={brief} />;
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
          <OrderStatus order={row} />
          {row.activeRefund && can('trade:after-sale:list') ? (
            <Button
              type="link"
              size="small"
              onClick={() => navigate('/trade/refund?orderNo=' + encodeURIComponent(row.orderNo))}
            >
              查看售后
            </Button>
          ) : null}
        </Space>
      ),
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
    {
      title: '配送方式',
      dataIndex: 'deliveryType',
      valueType: 'select',
      width: 110,
      initialValue: query.deliveryType != null ? String(query.deliveryType) : undefined,
      valueEnum: { '1': { text: '快递（含历史未指定）' }, '2': { text: '门店自提' } },
      render: (_, row) =>
        row.deliveryType === 2 ? '门店自提' : row.deliveryType === 1 ? '快递' : '历史未指定',
    },
    ...(canSearchContacts
      ? [
          {
            title: '收件人姓名',
            dataIndex: 'receiverName',
            hideInTable: true,
            fieldProps: { maxLength: 100, placeholder: '完整姓名，精确匹配' },
          },
          {
            title: '收件电话',
            dataIndex: 'receiverMobile',
            hideInTable: true,
            fieldProps: { maxLength: 32, placeholder: '完整电话，精确匹配' },
          },
        ]
      : []),
    { title: '创建时间', dataIndex: 'createTime', search: false, width: 156 },
    {
      title: '操作',
      valueType: 'option',
      width: 154,
      render: (_, row) => [
        can('trade:fulfillment:ship') && canShip(row) && (
          <Button key="ship" type="link" onClick={() => beginShipment(row)}>
            {LIST_ACTION.ship}
          </Button>
        ),
        can('trade:order:update') && row.status === 'PENDING_PAYMENT' && (
          <Button key="price" type="link" onClick={() => setPriceOrder(row)}>
            {LIST_ACTION.adjustPrice}
          </Button>
        ),
        can('trade:order:update') &&
          row.deliveryType !== 2 &&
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
      <div className={styles.stack}>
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
        {canSeeStatistics &&
          (statistics.isError ? (
            <Alert
              type="warning"
              title="汇总读取失败"
              action={<Button onClick={() => void statistics.refetch()}>重试</Button>}
            />
          ) : (
            <Space wrap size="large" className={styles.summary}>
              <span>筛选订单应付合计 ¥{statistics.data?.orderPayPrice ?? '—'}</span>
            </Space>
          ))}
        <div className={styles.orderList}>
          <AdminProTable<OrderSummary>
            key={JSON.stringify([scope?.epoch, scope?.id, canSearchContacts])}
            formRef={searchForm}
            knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
            statusTabs={{
              activeKey: query.status ?? 'all',
              items: statusTabItems(orderTabs, counts.isSuccess ? counts.data : undefined),
              onChange: (key) =>
                setQuery({ ...query, status: key === 'all' ? undefined : key, pageNum: 1 }),
            }}
            scroll={{ x: '100%' }}
            rowKey="orderNo"
            columns={fulfillmentColumns(columns)}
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
              defaultHidden: ['activeRefund', 'createTime', 'trackingNo'],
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
              const receiverMobile =
                canSearchContacts && typeof values.receiverMobile === 'string'
                  ? values.receiverMobile.trim()
                  : '';
              if (receiverMobile && !/^[+0-9() -]{5,32}$/.test(receiverMobile)) {
                message.error('请输入完整收件电话');
                return;
              }
              setQuery({
                deliveryType:
                  Number(values.deliveryType) === 1
                    ? 1
                    : Number(values.deliveryType) === 2
                      ? 2
                      : undefined,
                receiverName:
                  canSearchContacts && typeof values.receiverName === 'string'
                    ? values.receiverName.trim()
                    : undefined,
                receiverMobile: receiverMobile || undefined,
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
            onReset={() => {
              searchForm.current?.setFieldsValue({
                orderNo: undefined,
                memberId: undefined,
                createRange: undefined,
                trackingNo: undefined,
                deliveryType: undefined,
                receiverName: undefined,
                receiverMobile: undefined,
              });
              setQuery({ pageNum: 1, pageSize: query.pageSize });
            }}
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
              onShip={beginShipment}
            />
          )}
        </div>
      </div>
      {operation && (
        <AdminModalForm<Omit<ShipmentRequest, 'requestNo'>>
          key={operation.requestNo}
          title={shipQueue.length ? `登记发货 · 剩余 ${shipQueue.length + 1} 单` : '登记发货'}
          description={`当前订单：${operation.orderNo}。${operation.deliveryType === 1 ? '将使用订单收件信息。' : '请核对收件信息。'}提交后不能修改物流。`}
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
                beginShipment(next);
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
          {operation.deliveryType !== 1 && (
            <>
              {' '}
              <ProFormText
                name="recipientName"
                label="收件人"
                rules={[{ required: operation.deliveryType === null, whitespace: true }]}
                fieldProps={{ maxLength: 100 }}
              />
              <ProFormText
                name="phone"
                label="联系电话"
                rules={[
                  {
                    required: operation.deliveryType === null,
                    pattern: /^[+0-9() -]{5,32}$/,
                    message: '请输入合法联系电话',
                  },
                ]}
                fieldProps={{ maxLength: 32 }}
              />
              <ProFormTextArea
                name="address"
                label="详细地址"
                rules={[{ required: operation.deliveryType === null, whitespace: true }]}
                fieldProps={{ maxLength: 500, showCount: true }}
              />
            </>
          )}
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
