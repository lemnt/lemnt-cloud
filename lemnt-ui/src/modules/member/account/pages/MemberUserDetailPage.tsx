import { useState } from 'react';
import { Alert, Button, Result, Space, Spin, Table } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { getAreas, areaName } from '@/modules/system/area/api/areaApi';
import { getOrders } from '@/modules/trade/fulfillment/api/fulfillmentApi';
import { fulfillmentKeys } from '@/modules/trade/fulfillment/constants';
import { checkoutStatusEnum } from '@/modules/mall/checkout/constants';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import {
  BusinessDetailLink,
  useBusinessBack,
  validBusinessKey,
} from '@/shared/components/BusinessDetailLink';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { usePermission } from '@/shared/hooks/usePermission';
import { MemberProfileDetails } from '../components/MemberProfileDetails';
import { MemberRelatedData } from '../components/MemberRelatedData';
import { memberTagsText } from '../memberProfileSummary';
import * as api from '../api/memberApi';
import { memberKeys, type MemberAddress } from '../types';

function MemberOrders({ id }: { id: string }) {
  const { can } = usePermission();
  const [pageNum, setPageNum] = useState(1);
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
          scroll={{ x: 'max-content' }}
          dataSource={rows.data?.records ?? []}
          loading={rows.isFetching}
          columns={[
            {
              title: '订单编号',
              dataIndex: 'orderNo',
              render: (_, row) => <BusinessDetailLink target="order" value={row.orderNo} />,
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
    </AdminDetailSection>
  );
}

function MemberDetails({ id }: { id: string }) {
  const { can } = usePermission();
  const allowed = can('member:user:query');
  const profile = useQuery({
    queryKey: memberKeys.detail(id),
    queryFn: async () => {
      const value = await api.getMember(id);
      if (value.id !== id) throw Error('返回的会员编号不匹配');
      return value;
    },
    enabled: allowed,
  });
  const areas = useQuery({
    queryKey: ['system-area-tree'],
    queryFn: getAreas,
    enabled: allowed && profile.isSuccess,
    staleTime: Infinity,
  });
  const addresses = useQuery({
    queryKey: [...memberKeys.detail(id), 'addresses'],
    queryFn: () => api.getMemberAddresses(id),
    enabled: allowed && profile.isSuccess && can('member:address:query'),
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
  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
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
      {can('member:address:query') && (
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
              scroll={{ x: 'max-content' }}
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
      )}
      <MemberOrders id={id} />
      <MemberRelatedData key={id} memberId={id} />
    </Space>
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
