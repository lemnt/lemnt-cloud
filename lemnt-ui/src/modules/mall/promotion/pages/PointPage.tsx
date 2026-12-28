import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { ActivityEntity } from '../components/activityListPresentation';
import { LIST_ACTION } from '@/shared/components/listActions';
import { activityStatusTabs } from '../components/activityListPresentation';
import { type ProColumns } from '@ant-design/pro-components';
import { App, Button, Popconfirm, Result } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/pointApi';
import type { PointActivity, PointActivityFilter } from '../types';

/** 积分商城活动管理。 */
export function PointActivityPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const [filters, setFilters] = useAdminListState<Pick<PointActivityFilter, 'status'>>(
    'filters',
    {},
  );
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const navigate = useNavigate();
  const rows = useQuery({
    queryKey: ['point', 'activities', filters, page],
    queryFn: () => api.getPointActivityPage({ ...filters, ...page }),
    enabled: can('mall:promotion:list'),
  });
  const change = useMutation({
    mutationFn: ({ id, remove }: { id: string; remove: boolean }) =>
      remove ? api.deletePointActivity(id) : api.closePointActivity(id),
  });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: ['point'] }, { throwOnError: true });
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
  const columns: ProColumns<PointActivity>[] = [
    {
      title: '商品',
      width: 270,
      dataIndex: 'spuName',
      search: false,
      render: (_, row) => (
        <ActivityEntity
          name={row.spuName ?? row.id}
          id={row.id}
          onDetail={
            can('mall:promotion:query')
              ? () =>
                  navigate(
                    `/mall/promotion/point-activity/edit?id=${encodeURIComponent(row.id)}&view=1`,
                  )
              : undefined
          }
        />
      ),
    },
    { title: '所需积分', width: 120, dataIndex: 'point', search: false },
    { title: '补差金额（元）', width: 130, dataIndex: 'price', search: false },
    {
      title: '活动库存',
      width: 110,
      dataIndex: 'stock',
      search: false,
      render: (_, row) => `${row.stock}/${row.totalStock}`,
    },
    { title: '排序', width: 80, dataIndex: 'sort', search: false },
    {
      title: '状态',
      width: 100,
      dataIndex: 'status',
      valueType: 'select',
      valueEnum: { 0: { text: '开启', status: 'Success' }, 1: { text: '关闭', status: 'Default' } },
    },
    { title: '活动编号', width: 182, dataIndex: 'id', search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 142,
      fixed: 'right',
      render: (_, row) => [
        row.status === 0 && can('mall:promotion:query') && can('mall:promotion:update') && (
          <Button
            key="edit"
            type="link"
            onClick={() =>
              navigate(`/mall/promotion/point-activity/edit?id=${encodeURIComponent(row.id)}`)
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
  if (!can('mall:promotion:list')) return <Result status="403" title="没有积分商城活动列表权限" />;
  return (
    <AdminListPage title="积分商城">
      <AdminProTable<PointActivity>
        fitContent
        loadError={
          rows.isError
            ? {
                title: '活动读取失败',
                description: String(rows.error),
                retry: () => rows.refetch(),
              }
            : undefined
        }
        workspaceColumns={{ defaultHidden: ['sort', 'id'] }}
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="main"
        statusTabs={activityStatusTabs(filters.status, (status) => {
          setFilters((current) => ({ ...current, status }));
          setPage((current) => ({ ...current, pageNum: 1 }));
        })}
        options={{ reload: false }}
        search={false}
        rowKey="id"

        columns={columns.map((column) =>
          column.dataIndex === 'status' ? { ...column, search: false } : column,
        )}
        dataSource={rows.data?.records ?? []}
        loading={rows.isFetching}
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
              onClick={() => navigate('/mall/promotion/point-activity/edit')}
            >
              新增积分活动
            </Button>
          ),
        ]}
      />
    </AdminListPage>
  );
}
