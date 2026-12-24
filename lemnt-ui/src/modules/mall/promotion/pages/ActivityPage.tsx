import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import {
  activityStatusTabs,
  ActivityEntity,
  rewardRuleOverview,
  discountRuleOverview,
  discountProductCount,
} from '../components/activityListPresentation';
import { type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Popconfirm, Result } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/promotionApi';
import type { ActivityKind, ActivityListRow, ActivityFilter } from '../types';

/** 两类活动共享列表和状态操作，各自保留独立规则与请求。 */
export function ActivityPage({ kind }: { kind: ActivityKind }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const editPath = `/mall/promotion/${kind}-activity/edit`;
  const label = kind === 'reward' ? '满减赠活动' : '限时折扣活动';
  const [filters, setFilters] = useAdminListState<Pick<ActivityFilter, 'name' | 'status'>>(
    'filters',
    {},
  );
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const rows = useQuery({
    queryKey: ['promotion', kind, 'page', filters, page],
    queryFn: () => api.getActivityPage(kind, { ...filters, ...page }),
    enabled: can('mall:promotion:list'),
  });
  const change = useMutation({
    mutationFn: ({ id, remove }: { id: string; remove: boolean }) =>
      remove ? api.deleteActivity(kind, id) : api.closeActivity(kind, id),
  });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: ['promotion', kind] }, { throwOnError: true });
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
  const columns: ProColumns<ActivityListRow>[] = [
    {
      title: '活动名称',
      dataIndex: 'name',
      render: (_, row) => (
        <ActivityEntity
          name={row.name}
          id={row.id}
          onDetail={
            can('mall:promotion:query')
              ? () => navigate(`${editPath}?id=${encodeURIComponent(row.id)}&view=1`)
              : undefined
          }
        />
      ),
    },
    ...(kind === 'reward'
      ? [
          {
            title: '活动类型',
            key: 'conditionType',
            search: false,
            renderText: (_: unknown, row: ActivityListRow) =>
              row.conditionType === 'PRICE'
                ? '满金额'
                : row.conditionType === 'COUNT'
                  ? '满件数'
                  : '未返回',
          },
        ]
      : [
          {
            title: '折扣规则',
            key: 'discountRule',
            search: false,
            renderText: (_: unknown, row: ActivityListRow) => discountRuleOverview(row),
          },
          {
            title: '适用商品',
            key: 'productCount',
            search: false,
            renderText: (_: unknown, row: ActivityListRow) => discountProductCount(row),
          },
        ]),
    {
      title: '活动时间',
      dataIndex: 'startTime',
      search: false,
      renderText: (_, row) => `${row.startTime} 至 ${row.endTime}`,
    },
    ...(kind === 'reward'
      ? [
          {
            title: '规则概览',
            key: 'rewardRules',
            search: false,
            renderText: (_: unknown, row: ActivityListRow) => rewardRuleOverview(row),
          },
        ]
      : []),
    {
      title: '状态',
      dataIndex: 'status',
      valueType: 'select',
      valueEnum: { 0: { text: '开启', status: 'Success' }, 1: { text: '关闭', status: 'Default' } },
    },
    { title: '备注', dataIndex: 'remark', search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 196,
      fixed: 'right',
      render: (_, row) => [
        row.status === 0 && can('mall:promotion:update') && can('mall:promotion:query') && (
          <Button
            key="edit"
            type="link"
            onClick={() => navigate(`${editPath}?id=${encodeURIComponent(row.id)}`)}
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
  if (!can('mall:promotion:list')) return <Result status="403" title="没有活动列表权限" />;
  return (
    <AdminListPage title={label}>
      {rows.isError && (
        <Alert
          type="error"
          title="活动读取失败"
          description={String(rows.error)}
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      )}
      <AdminProTable<ActivityListRow>
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="main"
        statusTabs={activityStatusTabs(filters.status, (status) => {
          setFilters((current) => ({ ...current, status }));
          setPage((current) => ({ ...current, pageNum: 1 }));
        })}
        options={{ reload: false }}
        rowKey="id"
        scroll={{ x: 1000 }}
        columns={columns.map((column) =>
          column.dataIndex === 'status' ? { ...column, search: false } : column,
        )}
        dataSource={rows.data?.records ?? []}
        loading={rows.isFetching}
        onSubmit={(v) => {
          setFilters({
            name: typeof v.name === 'string' ? v.name : undefined,
            status: filters.status,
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
            <Button key="new" type="primary" onClick={() => navigate(editPath)}>
              新增{label}
            </Button>
          ),
        ]}
      />
    </AdminListPage>
  );
}
export function RewardActivityPage() {
  return <ActivityPage kind="reward" />;
}
export function DiscountActivityPage() {
  return <ActivityPage kind="discount" />;
}
