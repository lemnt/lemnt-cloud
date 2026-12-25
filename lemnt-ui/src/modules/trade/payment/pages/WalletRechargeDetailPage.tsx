import { Alert, Button, Result, Spin } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import {
  BusinessDetailLink,
  useBusinessBack,
  validBusinessKey,
} from '@/shared/components/BusinessDetailLink';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { usePermission } from '@/shared/hooks/usePermission';
import { getWalletRecharge } from '../api/rechargeApi';
import { RelatedPayments, RelatedPaymentRefunds } from '../components/PaymentRelations';
import { rechargeStatusEnum } from '../paymentPresentation';

export default function WalletRechargeDetailPage() {
  const [params] = useSearchParams();
  const raw = params.get('rechargeNo');
  const no = validBusinessKey('recharge', raw) ? raw : undefined;
  const { can } = usePermission();
  const allowed = can('trade:wallet-recharge:list') && can('trade:wallet-recharge:query');
  const listPath = useAdminListPath('/trade/wallet-recharge');
  const { back, backText } = useBusinessBack(listPath);
  const detail = useQuery({
    queryKey: ['trade:wallet-recharge', 'detail', no],
    queryFn: async () => {
      const value = await getWalletRecharge(no!);
      if (value.rechargeNo !== no) throw Error('返回的充值编号不匹配');
      return value;
    },
    enabled: allowed && !!no,
  });
  const value = detail.data;
  return (
    <AdminEditPage title="充值单详情" wide onBack={back} backText={backText}>
      {!allowed ? (
        <Result status="403" title="没有充值单详情权限" />
      ) : !no ? (
        <Result status="404" title="充值编号不合法" />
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
          key={value.rechargeNo}
          defaultActiveKey="overview"
          items={[
            {
              key: 'overview',
              label: '基本信息',
              children: (
                <AdminDetailSection
                  title="充值单概况"
                  items={[
                    { key: 'no', label: '充值单号', children: value.rechargeNo },
                    {
                      key: 'member',
                      label: '会员编号',
                      children: <BusinessDetailLink target="member" value={value.memberId} />,
                    },
                    {
                      key: 'wallet',
                      label: '钱包编号',
                      children: (
                        <BusinessDetailLink target="wallet" value={value.memberId}>
                          {value.walletId}
                        </BusinessDetailLink>
                      ),
                    },
                    { key: 'request', label: '请求编号', children: value.requestNo },
                    { key: 'package', label: '充值套餐编号', children: value.packageId ?? '—' },
                    { key: 'created', label: '创建时间', children: value.createTime ?? '—' },
                    { key: 'pay', label: '支付金额（元）', children: value.payPrice },
                    { key: 'bonus', label: '赠送金额（元）', children: value.bonusPrice },
                    { key: 'total', label: '到账金额（元）', children: value.totalPrice },
                    { key: 'status', label: '状态', children: rechargeStatusEnum[value.status] },
                    { key: 'channel', label: '渠道', children: value.channelCode || '—' },
                    { key: 'paid', label: '到账时间', children: value.paidTime || '—' },
                    { key: 'refunded', label: '退款时间', children: value.refundedTime || '—' },
                  ]}
                />
              ),
            },
            ...(can('trade:payment:list')
              ? [
                  {
                    key: 'payments',
                    label: '关联支付单',
                    children: <RelatedPayments key={value.rechargeNo} orderNo={value.rechargeNo} />,
                  },
                ]
              : []),
            ...(can('trade:payment-refund:list')
              ? [
                  {
                    key: 'refunds',
                    label: '退款流水',
                    children: (
                      <RelatedPaymentRefunds
                        key={value.rechargeNo}
                        filter={{ afterSaleNo: value.rechargeNo }}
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
