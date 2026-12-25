import { useState } from 'react';
import { Alert, App, Button, Spin } from 'antd';
import { ProFormTextArea } from '@ant-design/pro-components';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import { getOrderRemark, updateOrderRemark } from '../api/fulfillmentApi';
import { fulfillmentKeys } from '../constants';

export default function OrderRemarkPanel({ orderNo }: { orderNo: string }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: [...fulfillmentKeys.all, 'remark', orderNo],
    queryFn: () => getOrderRemark(orderNo),
    enabled: can('trade:order:query'),
    gcTime: 0,
  });
  const save = useMutation({ mutationFn: (remark: string) => updateOrderRemark(orderNo, remark) });
  if (!can('trade:order:query')) return null;
  return (
    <AdminDetailSection compact title="后台备注">
      {query.isPending ? (
        <Spin />
      ) : query.isError ? (
        <Alert
          type="error"
          title="订单备注读取失败"
          action={<Button onClick={() => query.refetch()}>重试</Button>}
        />
      ) : (
        <>
          <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {query.data || '未填写'}
          </div>
          {can('trade:order:remark') && (
            <Button type="link" onClick={() => setOpen(true)}>
              修改备注
            </Button>
          )}
        </>
      )}
      {open && can('trade:order:remark') && (
        <AdminModalForm<{ remark: string }>
          title="修改后台备注"
          description="空内容将清除备注，不修改订单金额或状态。"
          open
          initialValues={{ remark: query.data ?? '' }}
          onOpenChange={(value) => {
            if (!value && !save.isPending) setOpen(false);
          }}
          modalProps={{
            destroyOnHidden: true,
            maskClosable: !save.isPending,
            closable: !save.isPending,
          }}
          submitter={{ submitButtonProps: { loading: save.isPending } }}
          onFinish={async ({ remark }) => {
            if (!can('trade:order:remark')) return false;
            try {
              await save.mutateAsync(remark ?? '');
            } catch (error) {
              message.error(String(error));
              return false;
            }
            setOpen(false);
            message.success('备注已修改');
            try {
              await client.invalidateQueries(
                { queryKey: fulfillmentKeys.all },
                { throwOnError: true },
              );
            } catch {
              message.warning('备注修改成功，刷新失败，请重新加载');
            }
            return true;
          }}
        >
          <ProFormTextArea
            name="remark"
            label="备注"
            fieldProps={{ maxLength: 500, showCount: true }}
          />
        </AdminModalForm>
      )}
    </AdminDetailSection>
  );
}
