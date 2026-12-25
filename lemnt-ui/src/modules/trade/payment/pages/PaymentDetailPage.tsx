import { Alert, Button, Result, Spin } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import {
  BusinessDetailLink,
  paymentAfterSaleTarget,
  paymentOrderTarget,
  useBusinessBack,
  validBusinessKey,
} from '@/shared/components/BusinessDetailLink';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { usePermission } from '@/shared/hooks/usePermission';
import { getPayment, getRefund, type PaymentRecord, type RefundRecord } from '../api/paymentApi';
import { paymentOrderStates, paymentStates, refundStates } from '../paymentPresentation';
import { RelatedPaymentRefunds } from '../components/PaymentRelations';

export function PaymentDetailPage() {
  return <TransactionDetailPage refund={false} />;
}
export function PaymentRefundDetailPage() {
  return <TransactionDetailPage refund />;
}

function TransactionDetailPage({ refund }: { refund: boolean }) {
  const [params] = useSearchParams();
  const no = params.get(refund ? 'refundNo' : 'paymentNo');
  const key = validBusinessKey(refund ? 'paymentRefund' : 'payment', no) ? no : undefined;
  const { can } = usePermission();
  const prefix = refund ? 'trade:payment-refund' : 'trade:payment';
  const allowed = can(prefix + ':list') && can(prefix + ':query');
  const listPath = useAdminListPath(refund ? '/trade/payment-refund' : '/trade/payment');
  const { back, backText } = useBusinessBack(listPath);
  const detail = useQuery<PaymentRecord | RefundRecord>({
    queryKey: ['trade-payment', refund, 'detail', key],
    queryFn: async () => {
      const value = refund ? await getRefund(key!) : await getPayment(key!);
      if (('refundNo' in value ? value.refundNo : value.paymentNo) !== key)
        throw Error('返回的交易编号不匹配');
      return value;
    },
    enabled: allowed && !!key,
  });
  const title = refund ? '支付退款详情' : '支付单详情';
  const value = detail.data;
  return (
    <AdminEditPage title={title} wide onBack={back} backText={backText}>
      {!allowed ? (
        <Result status="403" title={`没有${title}权限`} />
      ) : !key ? (
        <Result status="404" title="交易编号不合法" />
      ) : detail.isError ? (
        <Alert
          type="error"
          title="详情读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      ) : !value ? (
        <Spin />
      ) : (
        <AdminDetailTabs
          key={'refundNo' in value ? value.refundNo : value.paymentNo}
          defaultActiveKey="overview"
          items={[
            {
              key: 'overview',
              label: '基本信息',
              children: (
                <AdminDetailSection
                  title={title}
                  items={[
                    ...('refundNo' in value
                      ? [
                          { key: 'refund', label: '退款交易号', children: value.refundNo },
                          {
                            key: 'after',
                            label: '售后单号/业务单号',
                            children: (
                              <BusinessDetailLink
                                target={paymentAfterSaleTarget(value.afterSaleNo)}
                                value={value.afterSaleNo}
                              />
                            ),
                          },
                        ]
                      : [
                          { key: 'id', label: '支付单ID', children: value.id },
                          {
                            key: 'paymentOrderNo',
                            label: '支付主单号',
                            children: value.paymentOrderNo ?? '—',
                          },
                          {
                            key: 'paymentOrderStatus',
                            label: '支付主单状态',
                            children:
                              value.paymentOrderStatus == null
                                ? '—'
                                : (paymentOrderStates[
                                    value.paymentOrderStatus as keyof typeof paymentOrderStates
                                  ] ?? value.paymentOrderStatus),
                          },
                          {
                            key: 'feeRate',
                            label: '成交费率',
                            children:
                              value.channelFeeRate == null ? '—' : value.channelFeeRate + '%',
                          },
                          {
                            key: 'feeAmount',
                            label: '按费率计算手续费（元）',
                            children: value.channelFeeAmount ?? '—',
                          },
                        ]),
                    {
                      key: 'payment',
                      label: '支付单号',
                      children:
                        'refundNo' in value ? (
                          <BusinessDetailLink target="payment" value={value.paymentNo} />
                        ) : (
                          value.paymentNo
                        ),
                    },
                    {
                      key: 'order',
                      label: '业务订单号',
                      children: (
                        <BusinessDetailLink
                          target={paymentOrderTarget(value.orderNo)}
                          value={value.orderNo}
                        />
                      ),
                    },
                    { key: 'amount', label: '金额（元）', children: value.amount },
                    { key: 'channel', label: '渠道', children: value.channel },
                    {
                      key: 'status',
                      label: '状态',
                      children:
                        'refundNo' in value
                          ? refundStates[value.status]
                          : paymentStates[value.status],
                    },
                    {
                      key: 'channelNo',
                      label: '渠道交易号',
                      children:
                        ('refundNo' in value ? value.channelRefundNo : value.channelTradeNo) || '—',
                    },
                  ]}
                />
              ),
            },
            ...(!('refundNo' in value) && can('trade:payment-refund:list')
              ? [
                  {
                    key: 'refunds',
                    label: '退款流水',
                    children: (
                      <RelatedPaymentRefunds
                        key={value.paymentNo}
                        filter={{ paymentNo: value.paymentNo }}
                      />
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}
    </AdminEditPage>
  );
}
