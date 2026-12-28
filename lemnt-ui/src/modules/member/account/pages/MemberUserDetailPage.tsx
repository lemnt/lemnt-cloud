import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { MemberOverview } from '../components/MemberOverview';
import { useState } from 'react';
import { Alert, Button, Result, Spin } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getAreas, areaName } from '@/modules/system/area/api/areaApi';
import { useSession } from '@/stores/userStore';
import { AdminDetailLink } from '@/shared/components/AdminDetailLink';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { OrderQuickPanel } from '@/modules/trade/fulfillment/components/OrderQuickPanel';
import type { OrderSummary } from '@/modules/trade/fulfillment/types';
import { getOrders } from '@/modules/trade/fulfillment/api/fulfillmentApi';
import { fulfillmentKeys } from '@/modules/trade/fulfillment/constants';
import { checkoutStatusEnum } from '@/modules/mall/checkout/constants';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { useAdminDetailTab } from '@/shared/hooks/useAdminDetailTab';
import {
  businessDetailPath,
  useBusinessBack,
  validBusinessKey,
} from '@/shared/components/BusinessDetailLink';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { usePermission } from '@/shared/hooks/usePermission';
import { MemberProfileDetails } from '../components/MemberProfileDetails';
import { MemberRelatedData } from '../components/MemberRelatedData';
import { memberTagsText } from '../memberProfileSummary';
import * as api from '../api/memberApi';
import {
  memberKeys,
  recordLabels,
  recordPermissions,
  type MemberAddress,
  type RecordKind,
} from '../types';

function MemberOrders({ id }: { id: string }) {
  const { can } = usePermission();
  const navigate = useNavigate();
  const location = useLocation();
  const menus = useSession((state) => state.menus);
  const [pageNum, setPageNum] = useAdminListState('pageNum', 1, `member-orders:${id}`);
  const [quickOrder, setQuickOrder] = useState<OrderSummary>();
  const detailPath = (no: string) => businessDetailPath('order', no, menus, can);
  const quickPath = quickOrder && detailPath(quickOrder.orderNo);
  const query = { memberId: id, pageNum, pageSize: 20 };
  const rows = useQuery({
    queryKey: fulfillmentKeys.orders(query),
    queryFn: async () => {
      const result = await getOrders(query);
      if (result.records.some((row) => row.memberId !== id)) throw Error('订单不属于当前会员');
      return result;
    },
    enabled: can('trade:fulfillment:list'),
  });
  if (!can('trade:fulfillment:list')) return null;
  return (
    <AdminDetailSection title="关联订单" compact>
      {rows.isError ? (
        <Alert
          type="error"
          title="关联订单读取失败"
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      ) : (
        <Table
          size="small"
          rowKey="orderNo"
          dataSource={rows.data?.records ?? []}
          loading={rows.isFetching}
          columns={[
            {
              title: '订单编号',
              dataIndex: 'orderNo',
              render: (_, row) => (
                <AdminDetailLink
                  value={row.orderNo}
                  onDetail={detailPath(row.orderNo) ? () => setQuickOrder(row) : undefined}
                />
              ),
            },
            { title: '应付金额（元）', dataIndex: 'totalAmount' },
            { title: '状态', render: (_, row) => checkoutStatusEnum[row.status].text },
            { title: '创建时间', dataIndex: 'createTime' },
          ]}
          pagination={{
            current: pageNum,
            pageSize: 20,
            total: rows.data?.total ?? 0,
            onChange: setPageNum,
            showSizeChanger: false,
          }}
        />
      )}
      {quickOrder && quickPath && (
        <OrderQuickPanel
          key={quickOrder.orderNo}
          order={quickOrder}
          onClose={() => setQuickOrder(undefined)}
          onDetail={() => {
            setQuickOrder(undefined);
            navigate(quickPath, { state: { businessOrigin: location.pathname } });
          }}
        />
      )}
    </AdminDetailSection>
  );
}

function MemberAddresses({ id }: { id: string }) {
  const { can } = usePermission();
  const addresses = useQuery({
    queryKey: [...memberKeys.detail(id), 'addresses'],
    queryFn: () => api.getMemberAddresses(id),
    enabled: can('member:user:query') && can('member:address:query'),
  });
  if (!can('member:user:query') || !can('member:address:query')) return null;
  return (
    <AdminDetailSection compact title="地址簿">
      {addresses.isError ? (
        <Alert
          type="error"
          title="地址读取失败"
          action={<Button onClick={() => addresses.refetch()}>重试</Button>}
        />
      ) : (
        <Table<MemberAddress>
          size="small"
          rowKey="id"
          loading={addresses.isFetching}
          dataSource={addresses.data ?? []}
          pagination={false}
          columns={[
            { title: '姓名', dataIndex: 'name' },
            { title: '手机号', dataIndex: 'mobile' },
            {
              title: '地区',
              render: (_, row) => row.areaName || `未识别地区（${row.areaId}）`,
            },
            { title: '详细地址', dataIndex: 'detailAddress' },
            { title: '默认', render: (_, row) => (row.defaultStatus ? '是' : '否') },
          ]}
        />
      )}
    </AdminDetailSection>
  );
}

function MemberDetails({ id }: { id: string }) {
  const { can } = usePermission();
  const allowed = can('member:user:query');
  const hasRecords =
    (Object.keys(recordLabels) as RecordKind[]).some((kind) => can(recordPermissions[kind])) ||
    can('mall:coupon:list') ||
    (can('trade:wallet:list') && can('trade:wallet:query')) ||
    can('trade:brokerage:list');
  const tabs = useAdminDetailTab(
    [
      'profile',
      ...(can('trade:fulfillment:list') ? ['orders'] : []),
      ...(hasRecords ? ['records'] : []),
      ...(can('member:address:query') ? ['addresses'] : []),
    ],
    'profile',
  );
  const profile = useQuery({
    queryKey: memberKeys.detail(id),
    queryFn: () => api.getMember(id),
    enabled: allowed,
  });
  const areas = useQuery({
    queryKey: ['system-area-tree'],
    queryFn: getAreas,
    enabled: allowed && profile.isSuccess,
    staleTime: Infinity,
  });
  if (profile.isError)
    return (
      <Alert
        type="error"
        title="会员详情读取失败"
        description={String(profile.error)}
        action={<Button onClick={() => profile.refetch()}>重试</Button>}
      />
    );
  if (!profile.data) return <Spin />;
  const value = profile.data;
  const profileContent = (
    <MemberProfileDetails
      value={value}
      tagsText={memberTagsText(value)}
      areaText={
        value.areaId == null
          ? '未记录'
          : areas.isPending
            ? `地区加载中（${value.areaId}）`
            : areas.isError
              ? `地区加载失败（${value.areaId}）`
              : (areaName(areas.data ?? [], value.areaId) ?? `未识别地区（${value.areaId}）`)
      }
    />
  );
  return (
    <AdminDetailStack>
      <MemberOverview value={value} />
      <AdminDetailTabs
        key={id}
        {...tabs}
        items={[
          {
            key: 'profile',
            label: '基本资料',
            children: <AdminDetailStack columns={2}>{profileContent}</AdminDetailStack>,
          },
          ...(can('trade:fulfillment:list')
            ? [{ key: 'orders', label: '关联订单', children: <MemberOrders id={id} /> }]
            : []),
          ...(hasRecords
            ? [
                {
                  key: 'records',
                  label: '资产与记录',
                  children: <MemberRelatedData key={id} memberId={id} />,
                },
              ]
            : []),
          ...(can('member:address:query')
            ? [{ key: 'addresses', label: '地址簿', children: <MemberAddresses id={id} /> }]
            : []),
        ]}
      />
    </AdminDetailStack>
  );
}

export default function MemberUserDetailPage() {
  const [params] = useSearchParams();
  const id = params.get('id');
  const { can } = usePermission();
  const listPath = useAdminListPath('/member/user');
  const { back, backText } = useBusinessBack(listPath);
  return (
    <AdminEditPage title="会员详情" wide onBack={back} backText={backText}>
      {!can('member:user:query') ? (
        <Result status="403" title="没有会员查询权限" />
      ) : !validBusinessKey('member', id) ? (
        <Result status="404" title="会员编号不合法" />
      ) : (
        <MemberDetails key={id} id={id} />
      )}
    </AdminEditPage>
  );
}
