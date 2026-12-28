import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useState } from 'react';
import { Alert, Button, Select } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { BusinessDetailLink, type BusinessTarget } from '@/shared/components/BusinessDetailLink';
import { usePermission } from '@/shared/hooks/usePermission';
import { getWalletTransactions, type WalletTransaction } from '../api/walletApi';

export const walletBizLabels: Record<string, string> = {
  RECHARGE: '充值',
  RECHARGE_REFUND: '充值退款',
  PAYMENT: '支付',
  PAYMENT_REFUND: '支付退款',
  UPDATE_BALANCE: '调整余额',
  TRANSFER: '转账',
  BROKERAGE_WITHDRAW: '佣金提现',
};

const walletBusinessTargets: Record<string, BusinessTarget> = {
  PAYMENT: 'payment',
  PAYMENT_REFUND: 'paymentRefund',
  RECHARGE: 'recharge',
  RECHARGE_REFUND: 'recharge',
};

export function WalletTransactions({ memberId }: { memberId: string }) {
  const { can } = usePermission();
  const [bizType, setBizType] = useState<string>();
  const [page, setPage] = useState({ pageNum: 1, pageSize: 20 });
  const allowed = can('trade:wallet:list') && can('trade:wallet:query');
  const rows = useQuery({
    queryKey: ['trade:wallet', 'transactions', memberId, bizType, page],
    queryFn: () => getWalletTransactions(memberId, { bizType, ...page }),
    enabled: allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (!allowed) return null;
  return (
    <AdminDetailSection title="钱包资金流水" compact>
      <Select
        aria-label="业务类型筛选"
        placeholder="全部业务类型"
        allowClear
        value={bizType}
        options={Object.entries(walletBizLabels).map(([value, label]) => ({ value, label }))}
        onChange={(value) => {
          setBizType(value);
          setPage((previous) => ({ ...previous, pageNum: 1 }));
        }}
        style={{ width: 200, marginBottom: 12 }}
      />
      {rows.isError && (
        <Alert
          type="error"
          title="钱包流水读取失败"
          description={String(rows.error)}
          action={<Button onClick={() => void rows.refetch()}>重试</Button>}
        />
      )}
      <Table<WalletTransaction>
        rowKey="transactionNo"
        size="small"
        loading={rows.isFetching}
        dataSource={rows.isError ? [] : (rows.data?.records ?? [])}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: rows.isError ? 0 : (rows.data?.total ?? 0),
          showSizeChanger: true,
          onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
        }}
        columns={[
          { title: '流水号', dataIndex: 'transactionNo', width: 170 },
          {
            title: '类型',
            dataIndex: 'bizType',
            render: (value: string) => walletBizLabels[value] ?? value,
          },
          { title: '说明', dataIndex: 'title' },
          {
            title: '业务单号',
            dataIndex: 'bizNo',
            width: 140,
            render: (_, row) => (
              <BusinessDetailLink
                target={
                  Object.hasOwn(walletBusinessTargets, row.bizType)
                    ? walletBusinessTargets[row.bizType]
                    : undefined
                }
                value={row.bizNo}
              />
            ),
          },
          { title: '金额（元）', dataIndex: 'amount', align: 'right' },
          { title: '交易后余额（元）', dataIndex: 'balanceAfter', align: 'right' },
          { title: '时间', dataIndex: 'createTime', width: 145 },
        ]}
      />
    </AdminDetailSection>
  );
}
