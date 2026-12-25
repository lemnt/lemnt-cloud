import { Alert, Button, Image, Spin, Table } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { useAdminDetailTab } from '@/shared/hooks/useAdminDetailTab';
import { usePermission } from '@/shared/hooks/usePermission';
import { useQuery } from '@tanstack/react-query';
import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { RelatedPaymentRefunds } from '@/modules/trade/payment/components/PaymentRelations';
import { getAfterSale, getAfterSaleLogs, getAfterSalePromotions } from '../api/fulfillmentApi';
import { fulfillmentKeys, refundStatusEnum, benefitStatusLabels } from '../constants';
const states: Record<number, string> = {
  10: '申请中',
  20: '同意退货',
  30: '买家已寄回',
  40: '等待退款',
  50: '已退款',
  61: '会员取消',
  62: '拒绝申请',
  63: '拒收退货',
};
/** 详情与日志独立加载，失败不展示虚构的成功状态。 */
export default function AfterSaleDetailPanel({ no }: { no: string }) {
  const { can } = usePermission();
  const hasRefunds = can('trade:payment-refund:list');
  const tabs = useAdminDetailTab(
    ['overview', 'benefits', ...(hasRefunds ? ['refunds'] : []), 'logs'],
    'overview',
  );
  const promotions = useQuery({
    queryKey: fulfillmentKeys.afterSalePromotions(no),
    queryFn: () => getAfterSalePromotions(no),
    enabled: tabs.activeKey === 'benefits',
    gcTime: 0,
  });
  const detail = useQuery({
    queryKey: [...fulfillmentKeys.all, 'after-sale', no],
    queryFn: async () => {
      const value = await getAfterSale(no);
      if (value.refundNo !== no) throw Error('返回的售后单号不匹配');
      return value;
    },
    gcTime: 0,
  });
  const logs = useQuery({
    queryKey: [...fulfillmentKeys.all, 'after-sale-logs', no],
    queryFn: () => getAfterSaleLogs(no),
    enabled: tabs.activeKey === 'logs',
    gcTime: 0,
  });
  return (
    <AdminDetailStack>
      {detail.isLoading && <Spin />}
      {detail.isError && (
        <Alert
          type="error"
          title="售后详情读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      )}
      {detail.data && (
        <>
          <AdminDetailSection
            compact
            title="售后单概况"
            items={[
              { key: 'no', label: '售后单号', children: detail.data.refundNo },
              {
                key: 'order',
                label: '订单编号',
                children: <BusinessDetailLink target="order" value={detail.data.orderNo} />,
              },
              {
                key: 'member',
                label: '会员编号',
                children: <BusinessDetailLink target="member" value={detail.data.memberId} />,
              },
              {
                key: 'paymentNo',
                label: '原支付单号',
                children: <BusinessDetailLink target="payment" value={detail.data.paymentNo} />,
              },
              { key: 'amount', label: '退款金额', children: `${detail.data.amount} 元` },
              {
                key: 'state',
                label: '当前状态',
                children: refundStatusEnum[detail.data.status].text,
              },
              {
                key: 'way',
                label: '售后方式',
                children:
                  detail.data.type === 'RETURN_REFUND'
                    ? '退货退款'
                    : detail.data.type === 'REFUND_ONLY'
                      ? '仅退款'
                      : '—',
              },
            ]}
          />
          <AdminDetailTabs
            {...tabs}
            items={[
              {
                key: 'overview',
                label: '商品及处理',
                children: (
                  <AdminDetailStack columns={2}>
                    <AdminDetailSection
                      compact
                      title="下单商品"
                      items={[
                        {
                          key: 'spu',
                          label: '下单商品',
                          children: (
                            <BusinessDetailLink target="spu" value={detail.data.spuId}>
                              {detail.data.spuName ?? '未记录'}
                            </BusinessDetailLink>
                          ),
                        },
                        { key: 'sku', label: 'SKU 编号', children: detail.data.skuId ?? '未记录' },
                        {
                          key: 'spec',
                          label: '下单规格',
                          children:
                            detail.data.specs == null
                              ? '未记录'
                              : detail.data.specs
                                  .map(
                                    (property) => `${property.specName}：${property.specValueName}`,
                                  )
                                  .join('；') || '无规格',
                        },
                        {
                          key: 'pic',
                          label: '下单图片',
                          children:
                            detail.data.picUrl && /^https?:\/\//i.test(detail.data.picUrl) ? (
                              <Image width={64} src={detail.data.picUrl} />
                            ) : (
                              '未记录'
                            ),
                        },
                        {
                          key: 'quantity',
                          label: '商品数量',
                          children: detail.data.quantity ?? '—',
                        },
                      ]}
                    />
                    <AdminDetailSection
                      compact
                      title="售后处理"
                      items={[
                        {
                          key: 'reason',
                          label: '申请原因',
                          children: detail.data.reason,
                          span: 'filled',
                        },
                        {
                          key: 'decision',
                          label: '处理原因',
                          children: detail.data.decisionReason ?? '—',
                          span: 'filled',
                        },
                        {
                          key: 'carrier',
                          label: '退货承运商',
                          children: detail.data.returnCarrierCode ?? '—',
                        },
                        {
                          key: 'tracking',
                          label: '退货运单',
                          children: detail.data.returnTrackingNo ?? '—',
                        },
                        {
                          key: 'shipped',
                          label: '寄回时间',
                          children: detail.data.returnShippedAt ?? '—',
                        },
                        {
                          key: 'received',
                          label: '收到退货时间',
                          children: detail.data.returnReceivedAt ?? '—',
                        },
                        {
                          key: 'refund',
                          label: '退款成功时间',
                          children: detail.data.refundTime ?? '—',
                        },
                      ]}
                    />
                  </AdminDetailStack>
                ),
              },
              {
                key: 'benefits',
                label: '退款优惠与权益',
                children: (
                  <AdminDetailStack>
                    {promotions.isLoading && <Spin />}
                    {promotions.isError && (
                      <Alert
                        type="error"
                        title="退款优惠读取失败"
                        action={<Button onClick={() => void promotions.refetch()}>重试</Button>}
                      />
                    )}
                    {promotions.data && (
                      <>
                        {promotions.data.snapshotStatus === 'LEGACY_PARTIAL' && (
                          <Alert type="info" title="历史退款分摊未完整记录" />
                        )}
                        <AdminDetailSection
                          compact
                          title="退款优惠与权益"
                          items={[
                            {
                              key: 'discount',
                              label: '本次商品优惠归因（元）',
                              children: promotions.data.discountAmount ?? '未记录',
                            },
                            {
                              key: 'shipping',
                              label: '本次运费优惠归因（元）',
                              children: promotions.data.deliveryDiscountPrice ?? '未记录',
                            },
                            {
                              key: 'return',
                              label: '应返使用积分',
                              children: promotions.data.returnUsePoint ?? '未记录',
                            },
                            {
                              key: 'deduct',
                              label: '应回收赠送积分',
                              children: promotions.data.deductGivePoint ?? '未记录',
                            },
                            {
                              key: 'benefit-status',
                              label: '权益处理',
                              children: benefitStatusLabels[promotions.data.benefitStatus],
                            },
                          ]}
                        >
                          <Table
                            size="small"
                            scroll={{ x: 'max-content' }}
                            pagination={false}
                            rowKey="key"
                            dataSource={promotions.data.promotions.map((row, index) => ({
                              ...row,
                              key: String(index),
                            }))}
                            columns={[
                              {
                                title: '原优惠来源',
                                dataIndex: 'promotionName',
                                render: (value: string | null) => value ?? '未记录',
                              },
                              {
                                title: '商品优惠归因（元）',
                                dataIndex: 'discountAmount',
                                render: (value: string | null) => value ?? '未记录',
                              },
                              {
                                title: '运费优惠归因（元）',
                                dataIndex: 'deliveryDiscountPrice',
                                render: (value: string | null) => value ?? '未记录',
                              },
                            ]}
                          />
                          <Alert
                            type="info"
                            title="优惠归因不叠加退款；应返积分需结合权益处理状态查看"
                          />
                        </AdminDetailSection>
                      </>
                    )}
                  </AdminDetailStack>
                ),
              },
              ...(hasRefunds
                ? [
                    {
                      key: 'refunds',
                      label: '关联支付退款流水',
                      children: <RelatedPaymentRefunds key={no} filter={{ afterSaleNo: no }} />,
                    },
                  ]
                : []),
              {
                key: 'logs',
                label: '操作记录',
                children: (
                  <AdminDetailStack>
                    {logs.isError ? (
                      <Alert
                        type="error"
                        title="售后日志读取失败"
                        action={<Button onClick={() => logs.refetch()}>重试</Button>}
                      />
                    ) : (
                      <AdminDetailSection compact title="操作记录">
                        <Table
                          size="small"
                          scroll={{ x: 'max-content' }}
                          rowKey="id"
                          loading={logs.isFetching}
                          dataSource={logs.data ?? []}
                          pagination={false}
                          columns={[
                            { title: '时间', dataIndex: 'createTime' },
                            {
                              title: '操作人',
                              render: (_, row) =>
                                row.userType === 0
                                  ? '系统'
                                  : `${row.userType === 1 ? '会员' : '后台用户'} ${row.userId}`,
                            },
                            { title: '操作', dataIndex: 'content' },
                            {
                              title: '状态变化',
                              render: (_, row) =>
                                `${row.beforeStatus == null ? '—' : states[row.beforeStatus]} → ${states[row.afterStatus]}`,
                            },
                          ]}
                        />
                      </AdminDetailSection>
                    )}
                  </AdminDetailStack>
                ),
              },
            ]}
          />
        </>
      )}
    </AdminDetailStack>
  );
}
