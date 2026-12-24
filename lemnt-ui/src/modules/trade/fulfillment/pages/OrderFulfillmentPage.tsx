import styles from '../fulfillment.module.css';
import { useState } from 'react';
import OrderLogPanel from './OrderLogPanel';
import {
  ProFormDigit,
  ProFormText,
  ProFormTextArea,
  type ProColumns,
} from '@ant-design/pro-components';
import { Alert, App, Button, Drawer, Descriptions, Result, Space, Spin, Table, Image } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { checkoutStatusEnum } from '../../../mall/checkout/constants';
import { checkoutKeys } from '../../../mall/checkout/hooks/checkoutKeys';
import { canShip, fulfillmentKeys } from '../constants';
import {
  getOrders,
  getOrderStatistics,
  getOrderWorkload,
  getOrder,
  getOrderPromotions,
  getRefundableItems,
  shipOrder,
  adjustOrderPrice,
  adjustOrderAddress,
} from '../api/fulfillmentApi';
import type { OrderAddressRequest, OrderSummary, PageQuery, ShipmentRequest } from '../types';
type Operation = { kind: 'ship'; orderNo: string; requestNo: string };
export default function OrderFulfillmentPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [query, setQuery] = useState<PageQuery>({ pageNum: 1, pageSize: 20 });
  const [detailNo, setDetailNo] = useState<string>();
  const [operation, setOperation] = useState<Operation>();
  const [priceOrder, setPriceOrder] = useState<OrderSummary>();
  const [addressOrder, setAddressOrder] = useState<OrderSummary>();
  const rows = useQuery({
    queryKey: fulfillmentKeys.orders(query),
    queryFn: () => getOrders(query),
    enabled: can('trade:fulfillment:list'),
  });
  const statisticsOrderNo = query.orderNo?.trim() || undefined;
  const canSeeStatistics = can('trade:fulfillment:list') && can('trade:order:summary');
  const statistics = useQuery({
    queryKey: fulfillmentKeys.orderStatistics(statisticsOrderNo),
    queryFn: () => getOrderStatistics(statisticsOrderNo),
    enabled: canSeeStatistics,
  });
  const canSeeWorkload =
    can('trade:fulfillment:list') && can('trade:after-sale:list') && can('trade:brokerage:list');
  const workload = useQuery({
    queryKey: fulfillmentKeys.orderWorkload,
    queryFn: getOrderWorkload,
    enabled: canSeeWorkload,
  });
  const promotions = useQuery({
    queryKey: fulfillmentKeys.orderPromotions(detailNo),
    queryFn: () => getOrderPromotions(detailNo!),
    enabled: !!detailNo && can('trade:fulfillment:query'),
    gcTime: 0,
  });
  const detail = useQuery({
    queryKey: fulfillmentKeys.detail(detailNo),
    queryFn: () => getOrder(detailNo!),
    enabled: !!detailNo && can('trade:fulfillment:query'),
    gcTime: 0,
  });
  const refundable = useQuery({
    queryKey: fulfillmentKeys.refundableItems(detailNo),
    queryFn: () => getRefundableItems(detailNo!),
    enabled:
      !!detailNo &&
      can('trade:after-sale:query') &&
      ['PAID', 'SHIPPED', 'COMPLETED', 'REFUNDED'].includes(detail.data?.status ?? ''),
    gcTime: 0,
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
    { title: '订单编号', dataIndex: 'orderNo', fieldProps: { maxLength: 40 } },
    { title: '会员', dataIndex: 'memberId', search: false },
    { title: '应付（元）', dataIndex: 'totalAmount', search: false },
    { title: '状态', dataIndex: 'status', valueEnum: checkoutStatusEnum },
    {
      title: '库存确认',
      search: false,
      renderText: (_, row) => (row.inventoryConfirmed ? '完成' : '未完成'),
    },
    {
      title: '待处理退款',
      search: false,
      renderText: (_, row) => (row.activeRefund ? '有（禁止发货）' : '无'),
    },
    { title: '运单号', dataIndex: 'trackingNo', search: false },
    { title: '创建时间', dataIndex: 'createTime', search: false },
    {
      title: '操作',
      valueType: 'option',
      render: (_, row) => [
        can('trade:fulfillment:query') && (
          <Button key="detail" type="link" onClick={() => setDetailNo(row.orderNo)}>
            详情
          </Button>
        ),
        can('trade:fulfillment:ship') && canShip(row) && (
          <Button
            key="ship"
            type="link"
            onClick={() =>
              setOperation({ kind: 'ship', orderNo: row.orderNo, requestNo: crypto.randomUUID() })
            }
          >
            发货
          </Button>
        ),
        can('trade:order:update') && row.status === 'PENDING_PAYMENT' && (
          <Button key="price" type="link" onClick={() => setPriceOrder(row)}>
            改价
          </Button>
        ),
        can('trade:order:update') &&
          (row.status === 'PENDING_PAYMENT' || row.status === 'PAID') && (
            <Button key="address" type="link" onClick={() => setAddressOrder(row)}>
              改址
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
        {rows.isError && (
          <Alert
            type="error"
            title="订单加载失败"
            description={String(rows.error)}
            action={<Button onClick={() => void rows.refetch()}>重试</Button>}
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
            <Spin spinning={workload.isFetching}>
              <Descriptions
                title="交易待办"
                size="small"
                bordered
                column={{ xs: 2, md: 4 }}
                items={[
                  { key: 'ship', label: '待发货', children: workload.data?.shipments ?? '—' },
                  { key: 'pickup', label: '待自提', children: workload.data?.pickups ?? '—' },
                  {
                    key: 'afterSale',
                    label: '售后待审核',
                    children: workload.data?.afterSales ?? '—',
                  },
                  {
                    key: 'withdraw',
                    label: '提现待审核',
                    children: workload.data?.withdrawals ?? '—',
                  },
                ]}
              />
            </Spin>
          ))}
        {canSeeStatistics && (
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
                bordered
                column={{ xs: 2, md: 4 }}
                title={statisticsOrderNo ? `订单 ${statisticsOrderNo} 汇总` : '全部订单汇总'}
                items={[
                  { key: 'orders', label: '订单数', children: statistics.data?.orderCount ?? '—' },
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
        )}
        <AdminProTable<OrderSummary>
          rowKey="orderNo"
          columns={columns}
          dataSource={rows.data?.records ?? []}
          loading={rows.isFetching}
          scroll={{ x: 1200 }}
          options={false}
          toolBarRender={() => [
            <Button
              key="refresh"
              loading={rows.isFetching}
              onClick={() => {
                void rows.refetch();
                if (canSeeStatistics) void statistics.refetch();
                if (canSeeWorkload) void workload.refetch();
              }}
            >
              刷新
            </Button>,
          ]}
          onSubmit={(values) =>
            setQuery({
              orderNo: typeof values.orderNo === 'string' ? values.orderNo : undefined,
              status: typeof values.status === 'string' ? values.status : undefined,
              pageNum: 1,
              pageSize: query.pageSize,
            })
          }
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
      </Space>
      <Drawer
        title="订单详情（收件信息仅用于履约）"
        open={!!detailNo && can('trade:fulfillment:query')}
        onClose={() => setDetailNo(undefined)}
        size="large"
        destroyOnHidden
      >
        {detail.isFetching && <Spin />}
        {detail.isError && (
          <Alert
            type="error"
            title="详情加载失败"
            description={String(detail.error)}
            action={<Button onClick={() => void detail.refetch()}>重试</Button>}
          />
        )}
        {can('trade:fulfillment:query') && detail.data && (
          <>
            <AdminDetailSection
              compact
              title="订单概况"
              items={[
                { key: 'order', label: '订单编号', children: detail.data.orderNo },
                {
                  key: 'state',
                  label: '状态',
                  children: checkoutStatusEnum[detail.data.status].text,
                },
                { key: 'amount', label: '应付金额', children: `${detail.data.totalAmount} 元` },
                {
                  key: 'comment',
                  label: '全部评价',
                  children:
                    detail.data.commentStatus === true
                      ? '已完成'
                      : detail.data.commentStatus === false
                        ? '未完成'
                        : '未记录',
                },
                {
                  key: 'finish',
                  label: '评价完成时间',
                  children: detail.data.finishTime ?? '未记录',
                },
                {
                  key: 'stock',
                  label: '库存确认',
                  children: detail.data.inventoryConfirmed ? '完成' : '未完成',
                },
                {
                  key: 'refund',
                  label: '待处理退款',
                  children: detail.data.activeRefund ? '有' : '无',
                },
              ]}
            />
            <AdminDetailSection
              compact
              title="收货与物流"
              items={[
                {
                  key: 'shipment',
                  label: '物流信息',
                  children: detail.data.shipment
                    ? `${detail.data.shipment.carrierCode} / ${detail.data.shipment.trackingNo}`
                    : '未发货',
                },
                {
                  key: 'recipient',
                  label: '收件人',
                  children: detail.data.shipment?.recipientName ?? '—',
                },
                { key: 'phone', label: '联系电话', children: detail.data.shipment?.phone ?? '—' },
                {
                  key: 'address',
                  label: '详细地址',
                  children: detail.data.shipment?.address ?? '—',
                  span: 'filled',
                },
                {
                  key: 'shipped',
                  label: '发货时间',
                  children: detail.data.shipment?.shippedAt ?? '—',
                },
                {
                  key: 'received',
                  label: '收货时间',
                  children: detail.data.shipment?.receivedAt ?? '—',
                },
              ]}
            />
            {promotions.isLoading && <Spin />}
            {promotions.isError && (
              <Alert
                type="error"
                title="优惠读取失败"
                action={<Button onClick={() => void promotions.refetch()}>重试</Button>}
              />
            )}
            {promotions.data && (
              <>
                {promotions.data.snapshotStatus === 'LEGACY_PARTIAL' && (
                  <Alert type="info" title="历史优惠信息不完整，未知金额不补零" />
                )}
                <AdminDetailSection
                  compact
                  title="优惠归因"
                  items={[
                    {
                      key: 'goods-discount',
                      label: '商品优惠',
                      children: promotions.data.summary.discountAmount ?? '未记录',
                    },
                    {
                      key: 'freight-discount',
                      label: '运费优惠',
                      children: promotions.data.summary.deliveryDiscountPrice ?? '未记录',
                    },
                    {
                      key: 'adjustment',
                      label: '人工调价差额',
                      children: promotions.data.summary.adjustmentAmount ?? '未记录',
                    },
                  ]}
                >
                  <Table
                    size="small"
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    rowKey="key"
                    title={() => '优惠来源与商品行分摊'}
                    dataSource={promotions.data.promotions.flatMap((promotion, p) =>
                      promotion.items.map((item, i) => ({
                        ...item,
                        key: `${p}:${i}`,
                        promotionName: promotion.promotionName,
                      })),
                    )}
                    columns={[
                      {
                        title: '优惠来源',
                        dataIndex: 'promotionName',
                        render: (value: string | null) => value ?? '未记录',
                      },
                      { title: '订单明细', dataIndex: 'orderItemId' },
                      {
                        title: '商品优惠（元）',
                        dataIndex: 'discountAmount',
                        render: (value: string | null) => value ?? '未记录',
                      },
                      {
                        title: '运费优惠（元）',
                        dataIndex: 'deliveryDiscountPrice',
                        render: (value: string | null) => value ?? '未记录',
                      },
                      {
                        title: '使用积分',
                        dataIndex: 'usePoint',
                        render: (value: string | null) => value ?? '未记录',
                      },
                      {
                        title: '赠送积分',
                        dataIndex: 'givePoint',
                        render: (value: string | null) => value ?? '未记录',
                      },
                    ]}
                  />
                </AdminDetailSection>
              </>
            )}
            <AdminDetailSection compact title="订单商品">
              <Table
                size="small"
                scroll={{ x: 'max-content' }}
                rowKey="productId"
                pagination={false}
                dataSource={detail.data.items}
                columns={[
                  {
                    title: '下单图片',
                    render: (_, row) =>
                      row.picUrl && /^https?:\/\//i.test(row.picUrl) ? (
                        <Image width={48} src={row.picUrl} />
                      ) : (
                        '未记录'
                      ),
                  },
                  { title: '订单项编号', dataIndex: 'orderItemId' },
                  {
                    title: '评价状态',
                    render: (_, row) =>
                      row.commentStatus === true
                        ? '已评价'
                        : row.commentStatus === false
                          ? '未评价'
                          : '未记录',
                  },
                  { title: '商品', dataIndex: 'productName' },
                  { title: 'SPU', render: (_, row) => row.spuName ?? '未记录' },
                  {
                    title: '下单规格',
                    render: (_, row) =>
                      row.specs == null
                        ? '未记录'
                        : row.specs
                            .map((property) => `${property.specName}：${property.specValueName}`)
                            .join('；') || '无规格',
                  },
                  { title: '单价（元）', dataIndex: 'unitPrice' },
                  { title: '数量', dataIndex: 'quantity' },
                  {
                    title: '已退数量',
                    render: (_, row) =>
                      refundable.data?.find((item) => item.orderItemId === row.orderItemId)
                        ?.refundedQuantity ?? '—',
                  },
                  {
                    title: '可申请数量',
                    render: (_, row) =>
                      refundable.data?.find((item) => item.orderItemId === row.orderItemId)
                        ?.refundableQuantity ?? '—',
                  },
                  { title: '原始小计（元）', dataIndex: 'lineAmount' },
                ]}
              />
            </AdminDetailSection>
            {refundable.isError && (
              <Alert
                type="error"
                title="售后数量读取失败"
                action={<Button onClick={() => void refundable.refetch()}>重试</Button>}
              />
            )}
            {detail.data.activeRefund && (
              <Alert type="info" title="该订单有售后处理中，完成后可继续申请剩余商品" />
            )}
            <OrderLogPanel orderNo={detail.data.orderNo} />
          </>
        )}
      </Drawer>
      {operation?.kind === 'ship' && (
        <AdminModalForm<Omit<ShipmentRequest, 'requestNo'>>
          key={operation.requestNo}
          title="登记发货"
          description="物流不可改写。请求失败可保留原表单重试；若关闭或刷新，请先核验订单结果。收件信息不保存在浏览器存储中。"
          open
          onOpenChange={(open) => {
            if (!open) setOperation(undefined);
          }}
          modalProps={{
            destroyOnHidden: true,
            maskClosable: !ship.isPending,
            closable: !ship.isPending,
            keyboard: !ship.isPending,
          }}
          loading={ship.isPending}
          onFinish={async (values) => {
            try {
              await ship.mutateAsync({
                no: operation.orderNo,
                data: { ...values, requestNo: operation.requestNo },
              });
              message.success('发货已登记');
              setOperation(undefined);
              await refresh();
              return true;
            } catch (error) {
              message.error(String(error));
              return false;
            }
          }}
        >
          <ProFormText
            name="carrierCode"
            label="承运商编码"
            rules={[{ required: true, whitespace: true }]}
            fieldProps={{ maxLength: 40 }}
          />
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
        <AdminModalForm<{ totalAmount: number }>
          open
          title={`订单 ${priceOrder.orderNo} 改价`}
          description="仅待支付订单可调价；新金额会按原行实付比例重分摊并写入操作日志。"
          initialValues={{ totalAmount: Number(priceOrder.totalAmount) }}
          modalProps={{ destroyOnHidden: true, maskClosable: !adjustPrice.isPending }}
          submitter={{ submitButtonProps: { loading: adjustPrice.isPending } }}
          onOpenChange={(open) => {
            if (!open) setPriceOrder(undefined);
          }}
          onFinish={async (values) => {
            try {
              const ok = await adjustPrice.mutateAsync({
                no: priceOrder.orderNo,
                totalAmount: values.totalAmount.toFixed(2),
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
          <ProFormDigit
            name="totalAmount"
            label="新应付金额（元）"
            min={0.01}
            max={1000000}
            fieldProps={{ precision: 2 }}
            rules={[{ required: true }]}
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
