import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import {
  activityLifecycleTabs,
  ActivityLifecycleTag,
  ActivityEntity,
  ActivityTimeRange,
} from '../components/activityListPresentation';
import { type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Popconfirm, Progress, Result, Space, Typography } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/combinationApi';
import type { CombinationActivity, CombinationActivityFilter, CombinationRecord } from '../types';

/** 拼团活动管理。 */
export function CombinationActivityPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const [filters, setFilters] = useAdminListState<
    Pick<CombinationActivityFilter, 'name' | 'lifecycle' | 'spuId'>
  >('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const navigate = useNavigate();
  const rows = useQuery({
    queryKey: ['combination', 'activities', filters, page],
    queryFn: () => api.getCombinationActivityPage({ ...filters, ...page }),
    enabled: can('mall:promotion:list'),
  });
  const change = useMutation({
    mutationFn: ({ id, remove }: { id: string; remove: boolean }) =>
      remove ? api.deleteCombinationActivity(id) : api.closeCombinationActivity(id),
  });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: ['combination'] }, { throwOnError: true });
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
  const columns: ProColumns<CombinationActivity>[] = [
    {
      title: '活动名称',
      width: 218,
      dataIndex: 'name',
      render: (_, row) => (
        <ActivityEntity
          name={row.name}
          id={row.id}
          onDetail={
            can('mall:promotion:query')
              ? () =>
                  navigate(
                    `/mall/promotion/combination-activity/edit?id=${encodeURIComponent(row.id)}&view=1`,
                  )
              : undefined
          }
        />
      ),
    },
    { title: '商品', width: 190, dataIndex: 'spuName', search: false },
    { title: '拼团价（元）', width: 108, dataIndex: 'combinationPrice', search: false },
    { title: '成团人数', width: 88, dataIndex: 'userSize', search: false },
    {
      title: '活动时间',
      width: 174,
      dataIndex: 'startTime',
      search: false,
      render: (_, row) => <ActivityTimeRange start={row.startTime} end={row.endTime} />,
    },
    {
      title: '状态',
      width: 108,
      dataIndex: 'lifecycle',
      search: false,
      render: (_, row) => <ActivityLifecycleTag row={row} />,
    },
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
            onClick={() =>
              navigate(`/mall/promotion/combination-activity/edit?id=${encodeURIComponent(row.id)}`)
            }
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
  if (!can('mall:promotion:list')) return <Result status="403" title="没有拼团活动列表权限" />;
  return (
    <AdminListPage title="拼团活动">
      {rows.isError && (
        <Alert
          type="error"
          title="活动读取失败"
          description={String(rows.error)}
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      )}
      <AdminProTable<CombinationActivity>
        fitContent
        workspaceColumns={{}}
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
            spuId: typeof v.spuId === 'string' ? v.spuId : undefined,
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
              onClick={() => navigate('/mall/promotion/combination-activity/edit')}
            >
              新增拼团活动
            </Button>
          ),
        ]}
      />
    </AdminListPage>
  );
}

const refundProgressLabels: Record<string, string> = {
  PENDING: '待处理',
  NEXT_LINE: '处理中',
  WAIT_ORDER: '核对订单中',
  DELIVERY_UNCONFIRMED: '待重试',
  WAIT_APPROVAL: '待商家审核',
  WAIT_FUNDS: '待退款确认',
  WAIT_EFFECTS: '待权益返还',
  REVIEW: '需人工核对',
  DONE: '退款及权益已确认',
};

/** 拼团记录只读查询。 */
export function CombinationRecordPage() {
  const { can } = usePermission();
  const [filters, setFilters] = useAdminListState<{
    userId?: string;
    spuName?: string;
    headId?: string;
    activityId?: string;
    status?: 0 | 1 | 2;
  }>('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const rows = useQuery({
    queryKey: ['combination', 'records', filters, page],
    queryFn: () => api.getCombinationRecordPage({ ...filters, ...page }),
    enabled: can('mall:promotion:list'),
  });
  const columns: ProColumns<CombinationRecord>[] = [
    {
      title: '商品',
      dataIndex: 'spuName',
      width: 202,
      fieldProps: { maxLength: 100 },
      render: (_, row) => (
        <Space orientation="vertical" size={0}>
          <Typography.Text ellipsis={{ tooltip: row.spuName }}>
            <BusinessDetailLink target="spu" value={row.spuId}>
              {row.spuName}
            </BusinessDetailLink>
          </Typography.Text>
          <Typography.Text type="secondary" ellipsis={{ tooltip: row.id }}>
            记录编号：{row.id}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: '会员',
      dataIndex: 'nickname',
      search: false,
      width: 172,
      render: (_, row) => (
        <Space orientation="vertical" size={0}>
          <Typography.Text ellipsis={{ tooltip: row.nickname ?? row.userId }}>
            {row.userId === '0' ? (
              '系统补位（非会员）'
            ) : (
              <BusinessDetailLink target="member" value={row.userId}>
                {row.nickname || row.userId}
              </BusinessDetailLink>
            )}
          </Typography.Text>
          {row.userId !== '0' && row.nickname && (
            <Typography.Text type="secondary">{row.userId}</Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: '记录范围',
      dataIndex: 'teamView',
      hideInTable: true,
      valueType: 'select',
      valueEnum: { heads: { text: '仅看开团团长' }, all: { text: '全部参团记录' } },
    },
    {
      title: '会员编号',
      dataIndex: 'userId',
      hideInTable: true,
      fieldProps: { maxLength: 19 },
    },
    {
      title: '成团进度',
      dataIndex: 'userCount',
      width: 112,
      search: false,
      render: (_, row) => (
        <div>
          <Typography.Text>
            {row.userCount}/{row.userSize} 人{' '}
            {row.status === 1 && row.virtualGroup ? '（到期自动成团）' : ''}
          </Typography.Text>
          {row.userSize > 0 && (
            <Progress
              percent={Math.min(100, Math.max(0, (row.userCount / row.userSize) * 100))}
              status={row.status === 2 ? 'exception' : row.status === 1 ? 'success' : 'normal'}
              showInfo={false}
              size="small"
            />
          )}
        </div>
      ),
    },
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
        0: { text: '进行中', status: 'Processing' },
        1: { text: '成功', status: 'Success' },
        2: { text: '失败', status: 'Error' },
      },
    },
    {
      title: '失败团售后',
      dataIndex: 'refundProgress',
      search: false,
      width: 122,
      render: (_, row) => refundProgressLabels[row.refundProgress ?? ''] ?? '—',
    },
    { title: '到期时间', dataIndex: 'expireTime', search: false, width: 172 },
    { title: '活动编号', dataIndex: 'activityId', width: 164 },
    { title: '记录编号', dataIndex: 'id', search: false, width: 168 },
    { title: '团长记录编号', dataIndex: 'headId', search: false, width: 168 },
    { title: '拼团价（元）', dataIndex: 'combinationPrice', search: false, width: 106 },
    { title: '结束时间', dataIndex: 'endTime', search: false, width: 172 },
  ];
  if (!can('mall:promotion:list')) return <Result status="403" title="没有拼团记录列表权限" />;
  return (
    <AdminListPage title="拼团记录">
      <AdminProTable<CombinationRecord>
        fitContent
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="list-2"
        options={{ reload: false }}
        rowKey="id"
        workspaceColumns={{ defaultHidden: ['id', 'activityId', 'headId', 'endTime'] }}
        columns={columns}
        dataSource={!rows.isError ? (rows.data?.records ?? []) : []}
        loading={rows.isFetching}
        loadError={
          rows.isError ? { description: String(rows.error), retry: rows.refetch } : undefined
        }
        onSubmit={(v) => {
          setFilters({
            userId: typeof v.userId === 'string' ? v.userId.trim() || undefined : undefined,
            spuName: typeof v.spuName === 'string' ? v.spuName.trim() || undefined : undefined,
            headId: v.teamView === 'heads' ? '0' : undefined,
            activityId:
              typeof v.activityId === 'string' ? v.activityId.trim() || undefined : undefined,
            status:
              v.status === 0 || v.status === '0'
                ? 0
                : v.status === 1 || v.status === '1'
                  ? 1
                  : v.status === 2 || v.status === '2'
                    ? 2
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
    </AdminListPage>
  );
}
