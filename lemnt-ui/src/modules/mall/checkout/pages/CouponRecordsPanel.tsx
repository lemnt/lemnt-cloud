import { LIST_ACTION } from '@/shared/components/listActions';
import { useRef } from 'react';
import { type ActionType, type ProColumns } from '@ant-design/pro-components';
import { App, Button, Popconfirm } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { usePermission } from '@/shared/hooks/usePermission';
import { getCouponRecords, revokeCoupon } from '../api/checkoutApi';
import { couponStatusEnum } from '../constants';
import { positiveId } from '../checkoutDecoders';
import { checkoutKeys } from '../hooks/checkoutKeys';
import type { CouponManagementRecord } from '../types';

/** 发券记录与撤回使用服务器分页和真实持券快照。 */
export default function CouponRecordsPanel() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const client = useQueryClient();
  const action = useRef<ActionType>(null);
  const revoke = useMutation({
    mutationFn: ({ memberId, id }: { memberId: string; id: string }) => revokeCoupon(memberId, id),
  });
  if (!can('mall:coupon:list')) return null;
  const columns: ProColumns<CouponManagementRecord>[] = [
    { title: '优惠券编号', width: 175, dataIndex: 'id', search: false },
    {
      title: '模板名称（发放时）',
      width: 225,
      dataIndex: ['terms', 'name'],
      search: false,
      render: (_, row) => (
        <BusinessDetailLink target="couponTemplate" value={row.templateId}>
          {row.terms?.name ?? row.templateId}
        </BusinessDetailLink>
      ),
    },
    { title: '会员编号', width: 175, dataIndex: 'memberId' },
    {
      title: '状态',
      width: 96,
      dataIndex: 'status',
      valueType: 'select',
      valueEnum: couponStatusEnum,
    },
    { title: '使用时间', width: 168, dataIndex: 'useTime', search: false },
    { title: '过期时间', width: 165, dataIndex: ['terms', 'validUntil'], search: false },
    { title: '模板编号', width: 175, dataIndex: 'templateId' },
    { title: '生效时间', width: 165, dataIndex: ['terms', 'validFrom'], search: false },
    { title: '使用订单', width: 182, dataIndex: 'orderNo', search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 142,
      fixed: 'right',
      render: (_, row) =>
        can('mall:coupon:remove') && (row.status === 'AVAILABLE' || row.status === 'EXPIRED')
          ? [
              <Popconfirm
                key="revoke"
                title="撤回该优惠券并归还领取名额？"
                onConfirm={async () => {
                  try {
                    await revoke.mutateAsync({ memberId: row.memberId, id: row.id });
                    message.success('已撤回');
                    action.current?.reload();
                    await client.invalidateQueries({ queryKey: checkoutKeys.templates() });
                  } catch (reason) {
                    message.error(String(reason));
                  }
                }}
              >
                <Button type="link" danger disabled={revoke.isPending}>
                  {LIST_ACTION.revoke}
                </Button>
              </Popconfirm>,
            ]
          : [],
    },
  ];
  return (
    <AdminProTable<CouponManagementRecord>
      fitContent
      workspaceColumns={{ defaultHidden: ['templateId', 'terms-validFrom', 'useTime', 'orderNo'] }}
      rememberContext="main"
      headerTitle="发券记录"
      rowKey="id"
      actionRef={action}
      columns={columns}

      pagination={{ defaultPageSize: 20, showSizeChanger: true, pageSizeOptions: [20, 50, 100] }}
      onRequestError={(reason) => message.error(String(reason))}
      request={async ({ current = 1, pageSize = 20, memberId, templateId, status }) =>
        getCouponRecords({
          pageNum: current,
          pageSize,
          memberId: memberId ? positiveId(String(memberId).trim()) : undefined,
          templateId: templateId ? positiveId(String(templateId).trim()) : undefined,
          status,
        })
      }
    />
  );
}
