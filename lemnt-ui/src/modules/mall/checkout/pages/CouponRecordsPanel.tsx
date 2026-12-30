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
import { CouponMemberPicker } from '../components/CouponMemberPicker';
import { positiveId } from '../checkoutDecoders';
import { checkoutKeys } from '../hooks/checkoutKeys';
import type { CouponManagementRecord } from '../types';

const sourceLabels: Record<string, string> = {
  USER: '会员领取',
  ADMIN: '后台发放',
  REGISTER: '注册赠送',
  GIFT: '活动赠券',
};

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
    {
      title: '优惠券名称',
      dataIndex: 'couponName',
      hideInTable: true,
      fieldProps: { maxLength: 100 },
    },
    {
      title: '领取日期',
      dataIndex: 'issuedRange',
      valueType: 'dateRange',
      hideInTable: true,
      search: {
        transform: ([issuedFrom, issuedThrough]: string[]) => ({ issuedFrom, issuedThrough }),
      },
    },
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
    {
      title: '会员编号',
      width: 175,
      dataIndex: 'memberId',
      // 只在已经拥有会员查询权限时提供昵称/手机号目录；无权限仍走已知编号。
      formItemRender: can('member:user:query')
        ? (_, config, form) => (
            <CouponMemberPicker
              value={config.value ?? form?.getFieldValue('memberId')}
              onChange={(id) => form?.setFieldValue('memberId', id)}
            />
          )
        : undefined,
      render: (_, row) => <BusinessDetailLink target="member" value={row.memberId} />,
    },
    {
      title: '优惠权益',
      key: 'benefit',
      width: 160,
      search: false,
      renderText: (_, row) => {
        const t = row.terms;
        if (!t) return '—';
        if (t.kind === 'FIXED' && t.fixedAmount != null)
          return `满 ${t.threshold} 元减 ${t.fixedAmount} 元`;
        if (t.kind === 'PERCENT' && t.discountPercent != null)
          return `满 ${t.threshold} 元付 ${t.discountPercent}%${t.discountLimit != null ? '，最多减 ' + t.discountLimit + ' 元' : ''}`;
        return '—';
      },
    },
    {
      title: '获取方式',
      dataIndex: 'issueSource',
      width: 94,
      search: false,
      renderText: (_, row) => (row.issueSource ? (sourceLabels[row.issueSource] ?? '—') : '—'),
    },
    { title: '领取时间', dataIndex: 'issuedAt', width: 165, search: false },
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
    {
      title: '使用订单',
      width: 182,
      dataIndex: 'orderNo',
      search: false,
      render: (_, row) => <BusinessDetailLink target="order" value={row.orderNo} />,
    },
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
      workspaceColumns={{
        defaultHidden: ['id', 'templateId', 'terms-validFrom', 'useTime', 'orderNo'],
      }}
      rememberContext="main"
      headerTitle="领取记录"
      rowKey="id"
      actionRef={action}
      columns={columns}

      pagination={{ defaultPageSize: 20, showSizeChanger: true, pageSizeOptions: [20, 50, 100] }}
      onRequestError={(reason) => message.error(String(reason))}
      request={async ({
        current = 1,
        pageSize = 20,
        memberId,
        templateId,
        status,
        couponName,
        issuedFrom,
        issuedThrough,
      }) =>
        getCouponRecords({
          pageNum: current,
          pageSize,
          memberId: memberId ? positiveId(String(memberId).trim()) : undefined,
          templateId: templateId ? positiveId(String(templateId).trim()) : undefined,
          status,
          couponName: typeof couponName === 'string' ? couponName.trim() || undefined : undefined,
          issuedFrom,
          issuedThrough,
        })
      }
    />
  );
}
