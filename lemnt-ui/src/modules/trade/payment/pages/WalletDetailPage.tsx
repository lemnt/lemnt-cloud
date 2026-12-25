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
import { getWallet } from '../api/walletApi';
import { WalletTransactions } from '../components/WalletTransactions';

export default function WalletDetailPage() {
  const [params] = useSearchParams();
  const raw = params.get('memberId');
  const id = validBusinessKey('wallet', raw) ? raw : undefined;
  const { can } = usePermission();
  const allowed = can('trade:wallet:list') && can('trade:wallet:query');
  const listPath = useAdminListPath('/trade/wallet');
  const { back, backText } = useBusinessBack(listPath);
  const detail = useQuery({
    queryKey: ['trade:wallet', 'detail', id],
    queryFn: async () => {
      const value = await getWallet(id!);
      if (value.memberId !== id) throw Error('返回的钱包不属于当前会员');
      return value;
    },
    enabled: allowed && !!id,
  });
  const value = detail.data;
  return (
    <AdminEditPage title="钱包详情" wide onBack={back} backText={backText}>
      {!allowed ? (
        <Result status="403" title="没有钱包查询权限" />
      ) : !id ? (
        <Result status="404" title="会员编号不合法" />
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
          key={value.memberId}
          defaultActiveKey="overview"
          items={[
            {
              key: 'overview',
              label: '基本信息',
              children: (
                <AdminDetailSection
                  title="钱包概况"
                  items={[
                    { key: 'id', label: '钱包编号', children: value.id },
                    {
                      key: 'member',
                      label: '会员编号',
                      children: <BusinessDetailLink target="member" value={value.memberId} />,
                    },
                    { key: 'balance', label: '可用余额', children: value.balance },
                    { key: 'freeze', label: '冻结金额', children: value.freezePrice },
                    { key: 'expense', label: '累计净消费', children: value.totalExpense },
                    { key: 'recharge', label: '累计充值', children: value.totalRecharge },
                  ]}
                />
              ),
            },
            {
              key: 'transactions',
              label: '资金流水',
              children: <WalletTransactions key={value.memberId} memberId={value.memberId} />,
            },
          ]}
        />
      )}
    </AdminEditPage>
  );
}
