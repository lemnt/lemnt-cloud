import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import {
  activityLifecycleTabs,
  ActivityLifecycleTag,
  ActivityEntity,
  ActivityTimeRange,
} from '../components/activityListPresentation';
import { useState } from 'react';
import type { ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Modal, Popconfirm, Result, Typography } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminDetailLink } from '@/shared/components/AdminDetailLink';
import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/bargainApi';
import type { BargainActivity, BargainActivityFilter, BargainRecord } from '../types';
import { BargainHelpRecords } from '../components/BargainHelpRecords';

/** 砍价活动管理。 */
export function BargainActivityPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const [filters, setFilters] = useAdminListState<
    Pick<BargainActivityFilter, 'name' | 'lifecycle'>
  >('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const navigate = useNavigate();
  const rows = useQuery({
    queryKey: ['bargain', 'activities', filters, page],
    queryFn: () => api.getBargainActivityPage({ ...filters, ...page }),
    enabled: can('mall:promotion:list'),
  });
  const change = useMutation({
    mutationFn: ({ id, remove }: { id: string; remove: boolean }) =>
      remove ? api.deleteBargainActivity(id) : api.closeBargainActivity(id),
  });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: ['bargain'] }, { throwOnError: true });
    } catch {
      message.warning('操作成功，刷新失败，请重新加载');
    }
  }
  async function mutate(id: string, remove: boolean) {
    try {
      await change.mutateAsync({ id, remove });
      message.success(remove ? '已删除' : '已关闭');
      await refresh();
    } catch (error) {
      message.error(String(error));
    }
  }
  const columns: ProColumns<BargainActivity>[] = [
    {
      title: '活动名称',
      width: 200,
      dataIndex: 'name',
      render: (_, row) => (
        <ActivityEntity
          name={row.name}
          id={row.id}
          onDetail={
            can('mall:promotion:query')
              ? () => navigate(`/mall/promotion/bargain-activity/edit?id=${row.id}&view=1`)
              : undefined
          }
        />
      ),
    },
    { title: '商品', width: 144, dataIndex: 'spuName', search: false },
    { title: '起始价（元）', width: 104, dataIndex: 'bargainFirstPrice', search: false },
    { title: '底价（元）', width: 100, dataIndex: 'bargainMinPrice', search: false },
    {
      title: '活动库存',
      width: 88,
      dataIndex: 'stock',
      search: false,
      render: (_, row) => `${row.stock}/${row.totalStock}`,
    },
    {
      title: '状态',
      width: 98,
      dataIndex: 'lifecycle',
      search: false,
      render: (_, row) => <ActivityLifecycleTag row={row} />,
    },
    {
      title: '活动时间',
      width: 174,
      dataIndex: 'startTime',
      search: false,
      render: (_, row) => <ActivityTimeRange start={row.startTime} end={row.endTime} />,
    },
    { title: '成功人数', width: 88, dataIndex: 'successCount', search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 138,
      fixed: 'right',
      render: (_, row) => [
        row.status === 0 && can('mall:promotion:query') && can('mall:promotion:update') && (
          <Button
            key="edit"
            type="link"
            onClick={() => navigate(`/mall/promotion/bargain-activity/edit?id=${row.id}`)}
          >
            {LIST_ACTION.edit}
          </Button>
        ),
        row.status === 0 && can('mall:promotion:update') && (
          <Popconfirm
            key="close"
            title="关闭后不能重新开启，确认关闭？"
            onConfirm={() => mutate(row.id, false)}
          >
            <Button type="link" disabled={change.isPending}>
              {LIST_ACTION.close}
            </Button>
          </Popconfirm>
        ),
        row.status === 1 && can('mall:promotion:delete') && (
          <Popconfirm
            key="delete"
            title="确认删除已关闭活动？"
            onConfirm={() => mutate(row.id, true)}
          >
            <Button type="link" danger disabled={change.isPending}>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];
  if (!can('mall:promotion:list')) return <Result status="403" title="没有砍价活动列表权限" />;
  return (
    <AdminListPage title="砍价活动">
      {rows.isError && (
        <Alert
          type="error"
          title="活动读取失败"
          description={String(rows.error)}
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      )}
      <AdminProTable<BargainActivity>
        fitContent
        workspaceColumns={{ defaultHidden: ['successCount'] }}
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="main"
        statusTabs={activityLifecycleTabs(filters.lifecycle, (lifecycle) => {
          setFilters((current) => ({ ...current, lifecycle }));
          setPage((current) => ({ ...current, pageNum: 1 }));
        })}
        options={{ reload: false }}
        rowKey="id"

        columns={columns}
        dataSource={rows.data?.records ?? []}
        loading={rows.isFetching}
        onSubmit={(v) => {
          setFilters({
            name: typeof v.name === 'string' ? v.name : undefined,
            lifecycle: filters.lifecycle,
          });
          setPage({ ...page, pageNum: 1 });
        }}
        onReset={() => {
          setFilters({});
          setPage({ ...page, pageNum: 1 });
        }}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: rows.data?.total ?? 0,
          onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
        }}
        toolBarRender={() => [
          <Button key="refresh" onClick={() => rows.refetch()} loading={rows.isFetching}>
            刷新
          </Button>,
          can('mall:promotion:create') && (
            <Button
              key="new"
              type="primary"
              onClick={() => navigate('/mall/promotion/bargain-activity/edit')}
            >
              新增砍价活动
            </Button>
          ),
        ]}
      />
    </AdminListPage>
  );
}

/** 砍价记录与助力只读查询。 */
export function BargainRecordPage() {
  const { can } = usePermission();
  const [filters, setFilters] = useAdminListState<{
    userId?: string;
    activityId?: string;
    status?: 1 | 2 | 3;
  }>('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const [helpFor, setHelpFor] = useState<BargainRecord>();
  const rows = useQuery({
    queryKey: ['bargain', 'records', filters, page],
    queryFn: () => api.getBargainRecordPage({ ...filters, ...page }),
    enabled: can('mall:promotion:list'),
  });
  const canViewHelps = can('mall:promotion:query');
  const columns: ProColumns<BargainRecord>[] = [
    {
      title: '记录编号',
      dataIndex: 'id',
      search: false,
      width: 168,
      render: (_, row) => (
        <AdminDetailLink
          value={row.id}
          onDetail={canViewHelps ? () => setHelpFor(row) : undefined}
        />
      ),
    },
    {
      title: '发起会员编号',
      dataIndex: 'userId',
      width: 164,
      render: (_, row) => <BusinessDetailLink target="member" value={row.userId} />,
    },
    {
      title: '商品',
      dataIndex: 'spuName',
      width: 190,
      search: false,
      render: (_, row) => (
        <Typography.Text ellipsis={{ tooltip: row.spuName ?? row.spuId }}>
          <BusinessDetailLink target="spu" value={row.spuId}>
            {row.spuName ?? row.spuId}
          </BusinessDetailLink>
        </Typography.Text>
      ),
    },
    { title: '当前价（元）', dataIndex: 'bargainPrice', search: false, width: 106 },
    {
      title: '关联订单',
      dataIndex: 'orderId',
      search: false,
      width: 166,
      render: (_, row) => <BusinessDetailLink target="orderId" value={row.orderId} />,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 94,
      valueType: 'select',
      valueEnum: {
        1: { text: '砍价中', status: 'Processing' },
        2: { text: '成功', status: 'Success' },
        3: { text: '失败', status: 'Error' },
      },
    },
    { title: '活动编号', dataIndex: 'activityId', width: 164 },
    { title: '起始价（元）', dataIndex: 'bargainFirstPrice', search: false, width: 106 },
    { title: '结束时间', dataIndex: 'endTime', search: false, width: 172 },
  ];
  if (!can('mall:promotion:list')) return <Result status="403" title="没有砍价记录列表权限" />;
  return (
    <AdminListPage title="砍价记录">
      <AdminProTable<BargainRecord>
        fitContent
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="list-2"
        options={{ reload: false }}
        rowKey="id"
        workspaceColumns={{ defaultHidden: ['activityId', 'bargainFirstPrice', 'endTime'] }}
        columns={columns}
        dataSource={!rows.isError ? (rows.data?.records ?? []) : []}
        loading={rows.isFetching}
        loadError={
          rows.isError ? { description: String(rows.error), retry: rows.refetch } : undefined
        }
        onSubmit={(v) => {
          setFilters({
            userId: typeof v.userId === 'string' ? v.userId : undefined,
            activityId: typeof v.activityId === 'string' ? v.activityId : undefined,
            status:
              v.status === 1 || v.status === '1'
                ? 1
                : v.status === 2 || v.status === '2'
                  ? 2
                  : v.status === 3 || v.status === '3'
                    ? 3
                    : undefined,
          });
          setPage({ ...page, pageNum: 1 });
        }}
        onReset={() => {
          setFilters({});
          setPage({ ...page, pageNum: 1 });
        }}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: rows.data?.total ?? 0,
          onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
        }}
        toolBarRender={() => [
          <Button key="refresh" onClick={() => rows.refetch()} loading={rows.isFetching}>
            刷新
          </Button>,
        ]}
      />
      {helpFor && canViewHelps && (
        <Modal
          open
          title="砍价助力记录"
          width={760}
          footer={null}
          onCancel={() => setHelpFor(undefined)}
        >
          <Typography.Paragraph type="secondary">砍价记录编号：{helpFor.id}</Typography.Paragraph>
          <BargainHelpRecords key={helpFor.id} recordId={helpFor.id} />
        </Modal>
      )}
    </AdminListPage>
  );
}
