import { Alert, Button, Result, Spin, Table, Image } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useSearchParams } from 'react-router-dom';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { useAdminDetailTab } from '@/shared/hooks/useAdminDetailTab';
import {
  BusinessDetailLink,
  useBusinessBack,
  validBusinessKey,
} from '@/shared/components/BusinessDetailLink';
import { RelatedPayments } from '@/modules/trade/payment/components/PaymentRelations';
import { usePermission } from '@/shared/hooks/usePermission';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { checkoutStatusEnum } from '../../../mall/checkout/constants';
import { fulfillmentKeys } from '../constants';
import {
  getOrder,
  getOrderReference,
  getOrderPromotions,
  getRefundableItems,
} from '../api/fulfillmentApi';
import OrderLogPanel from './OrderLogPanel';
import OrderRemarkPanel from './OrderRemarkPanel';
import OrderAfterSalesPanel from './OrderAfterSalesPanel';

export default function OrderDetailPage() {
  const [params] = useSearchParams();
  const no = params.get('orderNo');
  const id = params.get('orderId');
  const location = useLocation();
  const listPath = useAdminListPath('/trade/order');
  const { can } = usePermission();
  const allowed = can('trade:fulfillment:list') && can('trade:fulfillment:query');
  // 订单数值主键和业务订单号不是同一个字段；只允许一种明确的深链。
  const unambiguous = params.getAll('orderNo').length + params.getAll('orderId').length === 1;
  const referenceId =
    unambiguous && no === null && validBusinessKey('orderId', id) ? id : undefined;
  const reference = useQuery({
    queryKey: fulfillmentKeys.orderReference(referenceId),
    queryFn: () => getOrderReference(referenceId!),
    enabled: !!referenceId && allowed,
    gcTime: 0,
  });
  const referenceNo =
    reference.isSuccess && reference.data.orderId === referenceId
      ? reference.data.orderNo
      : undefined;
  const candidate = id === null ? no : referenceNo;
  const detailNo = unambiguous && validBusinessKey('order', candidate) ? candidate : undefined;
  const tabKeys = [
    'overview',
    'logistics',
    'promotion',
    ...(can('trade:payment:list') ? ['payment'] : []),
    ...(can('trade:after-sale:list') ? ['afterSale'] : []),
    'logs',
  ];
  const tabs = useAdminDetailTab(tabKeys, 'overview');
  const detail = useQuery({
    queryKey: fulfillmentKeys.detail(detailNo),
    queryFn: async () => {
      const value = await getOrder(detailNo!);
      if (value.orderNo !== detailNo) throw Error('返回的订单编号不匹配');
      return value;
    },
    enabled: !!detailNo && allowed,
    gcTime: 0,
  });
  const promotions = useQuery({
    queryKey: fulfillmentKeys.orderPromotions(detailNo),
    queryFn: () => getOrderPromotions(detailNo!),
    enabled: !!detailNo && allowed && detail.isSuccess && tabs.activeKey === 'promotion',
    gcTime: 0,
  });
  const refundable = useQuery({
    queryKey: fulfillmentKeys.refundableItems(detailNo),
    queryFn: () => getRefundableItems(detailNo!),
    enabled:
      !!detailNo &&
      allowed &&
      tabs.activeKey === 'overview' &&
      can('trade:after-sale:query') &&
      ['PAID', 'SHIPPED', 'COMPLETED', 'REFUNDED'].includes(detail.data?.status ?? ''),
    gcTime: 0,
  });
  const returnSearch =
    typeof location.state?.returnSearch === 'string' && location.state.returnSearch.startsWith('?')
      ? location.state.returnSearch
      : '';
  const { back, backText } = useBusinessBack(
    returnSearch ? listPath.split(/[?#]/, 1)[0] + returnSearch : listPath,
  );
  if (!allowed)
    return (
      <AdminEditPage title="订单详情" onBack={back} backText={backText}>
        <Result status="403" title="没有订单详情权限" />
      </AdminEditPage>
    );
  if (referenceId && !detailNo)
    return (
      <AdminEditPage title="订单详情" onBack={back} backText={backText}>
        {reference.isError ? (
          <Alert
            type="error"
            title="关联订单读取失败"
            description={String(reference.error)}
            action={<Button onClick={() => void reference.refetch()}>重试</Button>}
          />
        ) : reference.isSuccess ? (
          <Result status="404" title="返回的订单编号不合法" />
        ) : (
          <Spin />
        )}
      </AdminEditPage>
    );
  if (!detailNo)
    return (
      <AdminEditPage title="订单详情" onBack={back} backText={backText}>
        <Result status="404" title="订单编号不合法" />
      </AdminEditPage>
    );
  return (
    <AdminEditPage title="订单详情" wide onBack={back} backText={backText}>
      <AdminDetailStack>
        <Alert title="收件信息仅用于履约，订单价格与优惠以历史快照为准。" type="info" showIcon />
        {detail.isFetching && <Spin />}
        {detail.isError && (
          <Alert
            type="error"
            title="详情加载失败"
            description={String(detail.error)}
            action={<Button onClick={() => void detail.refetch()}>重试</Button>}
          />
        )}
        {can('trade:fulfillment:query') && detail.data && !detail.isError && (
          <>
            <AdminDetailSection
              title="订单概况"
              items={[
                { key: 'order', label: '订单编号', children: detail.data.orderNo },
                {
                  key: 'member',
                  label: '会员编号',
                  children: <BusinessDetailLink target="member" value={detail.data.memberId} />,
                },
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
            <AdminDetailTabs
              key={detail.data.orderNo}
              {...tabs}
              items={[
                {
                  key: 'overview',
                  label: '订单商品',
                  children: (
                    <AdminDetailStack>
                      <AdminDetailSection title="订单商品">
                        <Table
                          size="small"
                          scroll={{ x: 'max-content' }}
                          rowKey="rowKey"
                          pagination={false}
                          dataSource={detail.data.items.map((row, index) => ({
                            ...row,
                            rowKey: row.orderItemId ?? `legacy:${row.productId}:${index}`,
                          }))}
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
                            { title: 'SKU 编号', dataIndex: 'productId' },
                            { title: 'SKU 编码', dataIndex: 'productCode' },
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
                            {
                              title: 'SPU',
                              render: (_, row) => (
                                <BusinessDetailLink target="spu" value={row.spuId}>
                                  {row.spuName ?? '未记录'}
                                </BusinessDetailLink>
                              ),
                            },
                            {
                              title: '下单规格',
                              render: (_, row) =>
                                row.specs == null
                                  ? '未记录'
                                  : row.specs
                                      .map(
                                        (property) =>
                                          `${property.specName}：${property.specValueName}`,
                                      )
                                      .join('；') || '无规格',
                            },
                            { title: '单价（元）', dataIndex: 'unitPrice' },
                            { title: '数量', dataIndex: 'quantity' },
                            {
                              title: '已退数量',
                              render: (_, row) =>
                                refundable.data?.find(
                                  (item) => item.orderItemId === row.orderItemId,
                                )?.refundedQuantity ?? '—',
                            },
                            {
                              title: '可申请数量',
                              render: (_, row) =>
                                refundable.data?.find(
                                  (item) => item.orderItemId === row.orderItemId,
                                )?.refundableQuantity ?? '—',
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
                      <OrderRemarkPanel orderNo={detail.data.orderNo} />
                    </AdminDetailStack>
                  ),
                },
                {
                  key: 'logistics',
                  label: '收货与物流',
                  children: (
                    <AdminDetailSection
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
                        {
                          key: 'phone',
                          label: '联系电话',
                          children: detail.data.shipment?.phone ?? '—',
                        },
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
                  ),
                },
                {
                  key: 'promotion',
                  label: '优惠明细',
                  children: (
                    <AdminDetailStack>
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
                            title="优惠归因"
                            items={[
                              {
                                key: 'original',
                                label: '原始商品金额',
                                children: promotions.data.summary.originalAmount ?? '未记录',
                              },
                              {
                                key: 'freight',
                                label: '原始运费',
                                children: promotions.data.summary.deliveryOriginalPrice ?? '未记录',
                              },
                              {
                                key: 'pay',
                                label: '应付金额',
                                children: promotions.data.summary.payAmount,
                              },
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
                    </AdminDetailStack>
                  ),
                },
                ...(can('trade:payment:list')
                  ? [
                      {
                        key: 'payment',
                        label: '关联支付单',
                        children: (
                          <RelatedPayments
                            key={'pay:' + detail.data.orderNo}
                            orderNo={detail.data.orderNo}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(can('trade:after-sale:list')
                  ? [
                      {
                        key: 'afterSale',
                        label: '关联售后',
                        children: (
                          <OrderAfterSalesPanel
                            key={'after:' + detail.data.orderNo}
                            orderNo={detail.data.orderNo}
                          />
                        ),
                      },
                    ]
                  : []),
                {
                  key: 'logs',
                  label: '操作记录',
                  children: <OrderLogPanel orderNo={detail.data.orderNo} />,
                },
              ]}
            />
          </>
        )}
      </AdminDetailStack>
    </AdminEditPage>
  );
}
