import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Drawer, Result } from 'antd';
import {
  AdminDateRangeFilter,
  AdminStatisticsContent,
  AdminStatisticsSection,
  formatStatisticAmount,
} from '@/shared/components/AdminStatisticsPage';
import { usePermission } from '@/shared/hooks/usePermission';
import { getPaymentTrend, type PaymentTrendRange, type PaymentTrendDay } from '../api/paymentApi';

/** 按原到账日查看订单支付和钱包充值毛额。 */
export default function PaymentTrendDrawer({ onClose }: { onClose: () => void }) {
  const { can } = usePermission();
  const canView = can('trade:payment:list') && can('trade:wallet-recharge:list');
  const [range, setRange] = useState<PaymentTrendRange>();
  const trend = useQuery({
    queryKey: ['trade-payment', 'trend', range],
    queryFn: () => getPaymentTrend(range!),
    enabled: canView && !!range,
  });
  const emptyText = !range
    ? '请选择日期区间并查询'
    : trend.isError
      ? '到账趋势读取失败'
      : '该区间暂无到账记录';

  return (
    <Drawer title="到账趋势" open onClose={onClose} size="min(800px, 100vw)">
      <AdminStatisticsContent>
        {!canView ? (
          <Result status="403" title="没有到账趋势查询权限" />
        ) : (
          <>
            <AdminDateRangeFilter onFinish={setRange} loading={trend.isFetching} />
            {trend.isError && (
              <Alert
                type="error"
                title="到账趋势读取失败"
                description={String(trend.error)}
                action={<Button onClick={() => void trend.refetch()}>重试</Button>}
              />
            )}
            <AdminStatisticsSection title="按到账日统计（订单支付与充值毛额）">
              <Table<PaymentTrendDay>
                size="small"
                rowKey="date"
                loading={trend.isFetching}
                dataSource={trend.isError ? [] : (trend.data ?? [])}
                locale={{ emptyText }}
                pagination={{ pageSize: 15, showSizeChanger: false }}
                columns={[
                  { title: '到账日期', dataIndex: 'date', width: 120 },
                  { title: '成功支付笔数', dataIndex: 'payments', align: 'right', width: 120 },
                  {
                    title: '订单支付毛额（元）',
                    dataIndex: 'paid',
                    align: 'right',
                    render: formatStatisticAmount,
                  },
                  {
                    title: '充值实付毛额（元）',
                    dataIndex: 'recharged',
                    align: 'right',
                    render: formatStatisticAmount,
                  },
                ]}
              />
            </AdminStatisticsSection>
          </>
        )}
      </AdminStatisticsContent>
    </Drawer>
  );
}
