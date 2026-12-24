import { LIST_ACTION } from '@/shared/components/listActions';
import { useState } from 'react';
import { Alert, Button, Drawer, Table } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { usePermission } from '@/shared/hooks/usePermission';
import { getRefunds } from '../api/fulfillmentApi';
import { fulfillmentKeys, refundStatusEnum } from '../constants';
import type { RefundRequest } from '../types';
import AfterSaleDetailPanel from './AfterSaleDetailPanel';

export default function OrderAfterSalesPanel({ orderNo }: { orderNo: string }) {
  const { can } = usePermission();
  const [pageNum, setPageNum] = useState(1);
  const [detail, setDetail] = useState<string>();
  const query = { orderNo, pageNum, pageSize: 20 };
  const rows = useQuery({
    queryKey: fulfillmentKeys.refunds(query),
    queryFn: () => getRefunds(query),
    enabled: can('trade:after-sale:list'),
    gcTime: 0,
  });
  if (!can('trade:after-sale:list')) return null;
  return (
    <AdminDetailSection compact title="关联售后">
      {rows.isError && (
        <Alert
          type="error"
          title="关联售后读取失败"
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      )}
      <Table<RefundRequest>
        size="small"
        rowKey="refundNo"
        scroll={{ x: 'max-content' }}
        loading={rows.isFetching}
        dataSource={rows.data?.records ?? []}
        pagination={{
          current: pageNum,
          pageSize: 20,
          total: rows.data?.total ?? 0,
          onChange: setPageNum,
          showSizeChanger: false,
        }}
        columns={[
          { title: '售后单号', dataIndex: 'refundNo' },
          { title: '订单项编号', dataIndex: 'orderItemId' },
          { title: '申请金额（元）', dataIndex: 'amount' },
          { title: '状态', render: (_, row) => refundStatusEnum[row.status].text },
          {
            title: '操作',
            render: (_, row) =>
              can('trade:after-sale:query') && (
                <Button type="link" onClick={() => setDetail(row.refundNo)}>
                  {LIST_ACTION.detail}
                </Button>
              ),
          },
        ]}
      />
      <Drawer
        title="售后详情"
        open={!!detail && can('trade:after-sale:query')}
        onClose={() => setDetail(undefined)}
        size="large"
        destroyOnHidden
      >
        {detail && can('trade:after-sale:query') && <AfterSaleDetailPanel no={detail} />}
      </Drawer>
    </AdminDetailSection>
  );
}
