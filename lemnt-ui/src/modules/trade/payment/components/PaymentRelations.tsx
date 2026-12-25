import { useState } from 'react';
import { Alert, Button, Table } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { BusinessDetailLink, paymentAfterSaleTarget } from '@/shared/components/BusinessDetailLink';
import { usePermission } from '@/shared/hooks/usePermission';
import { getPayments, getRefunds } from '../api/paymentApi';
import { paymentStates, refundStates } from '../paymentPresentation';

/** 支付列表的 orderNo 是服务端精确筛选；不能用当前支付页的交易记录模拟关联。 */
export function RelatedPayments({ orderNo }: { orderNo: string }) {
  const { can } = usePermission();
  const [pageNum, setPageNum] = useState(1);
  const filters = { orderNo };
  const page = { pageNum, pageSize: 20 };
  const rows = useQuery({
    queryKey: ['trade-payment', false, filters, page],
    queryFn: async () => {
      const result = await getPayments({ ...filters, ...page });
      if (result.records.some((row) => row.orderNo !== orderNo))
        throw Error('支付单不属于当前业务订单');
      return result;
    },
    enabled: can('trade:payment:list'),
  });
  if (!can('trade:payment:list')) return null;
  return (
    <AdminDetailSection title="关联支付单" compact>
      {rows.isError ? (
        <Alert
          type="error"
          title="关联支付读取失败"
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      ) : (
        <Table
          size="small"
          rowKey="paymentNo"
          loading={rows.isFetching}
          dataSource={rows.data?.records ?? []}
          columns={[
            {
              title: '支付单号',
              dataIndex: 'paymentNo',
              render: (_, row) => <BusinessDetailLink target="payment" value={row.paymentNo} />,
            },
            { title: '支付金额（元）', dataIndex: 'amount' },
            { title: '支付渠道', dataIndex: 'channel' },
            { title: '状态', render: (_, row) => paymentStates[row.status] },
          ]}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: pageNum,
            pageSize: 20,
            total: rows.data?.total ?? 0,
            onChange: setPageNum,
            showSizeChanger: false,
          }}
        />
      )}
    </AdminDetailSection>
  );
}

type RefundRelationFilter =
  { afterSaleNo: string; paymentNo?: never } | { paymentNo: string; afterSaleNo?: never };

/** 售后单与支付交易的真实退款流水分别按具体业务编号过滤。 */
export function RelatedPaymentRefunds({ filter }: { filter: RefundRelationFilter }) {
  const { can } = usePermission();
  const [pageNum, setPageNum] = useState(1);
  const page = { pageNum, pageSize: 20 };
  const rows = useQuery({
    queryKey: ['trade-payment', true, filter, page],
    queryFn: async () => {
      const result = await getRefunds({ ...filter, ...page });
      if (
        result.records.some((row) =>
          filter.afterSaleNo !== undefined
            ? row.afterSaleNo !== filter.afterSaleNo
            : row.paymentNo !== filter.paymentNo,
        )
      )
        throw Error('退款交易不属于当前关联业务');
      return result;
    },
    enabled: can('trade:payment-refund:list'),
  });
  if (!can('trade:payment-refund:list')) return null;
  return (
    <AdminDetailSection title="关联支付退款流水" compact>
      {rows.isError ? (
        <Alert
          type="error"
          title="关联退款流水读取失败"
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      ) : (
        <Table
          size="small"
          rowKey="refundNo"
          loading={rows.isFetching}
          dataSource={rows.data?.records ?? []}
          columns={[
            {
              title: '退款交易号',
              render: (_, row) => (
                <BusinessDetailLink target="paymentRefund" value={row.refundNo} />
              ),
            },
            {
              title: '售后单号/业务单号',
              render: (_, row) => (
                <BusinessDetailLink
                  target={paymentAfterSaleTarget(row.afterSaleNo)}
                  value={row.afterSaleNo}
                />
              ),
            },
            {
              title: '原支付单号',
              render: (_, row) => <BusinessDetailLink target="payment" value={row.paymentNo} />,
            },
            { title: '退款金额（元）', dataIndex: 'amount' },
            { title: '状态', render: (_, row) => refundStates[row.status] },
          ]}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: pageNum,
            pageSize: 20,
            total: rows.data?.total ?? 0,
            onChange: setPageNum,
            showSizeChanger: false,
          }}
        />
      )}
    </AdminDetailSection>
  );
}
