import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { AdminDetailLink } from '@/shared/components/AdminDetailLink';
import { LIST_ACTION } from '@/shared/components/listActions';
import { type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Popconfirm, Result } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/payConfigApi';

const statusEnum = { 0: '启用', 1: '停用' } as const;

/** 支付渠道配置：配置明文不回显，编辑时留空表示保留原值。 */
export function PayChannelConfigPage() {
  const { can } = usePermission(),
    { message } = App.useApp(),
    cache = useQueryClient();
  const prefix = 'trade:pay-channel';
  const navigate = useNavigate();
  const [filters, setFilters] = useAdminListState<{
    code?: string;
    status?: 0 | 1;
  }>('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const definitions = useQuery({ ...api.definitionsQuery, enabled: can(prefix + ':list') });
  const rows = useQuery({
    queryKey: [prefix, filters, page],
    queryFn: () => api.getPayChannels({ ...filters, ...page }, definitions.data ?? []),
    enabled: can(prefix + ':list') && !!definitions.data,
  });
  const remove = useMutation({ mutationFn: (key: string) => api.deletePayChannel(key) });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: [prefix] }, { throwOnError: true });
    } catch {
      message.warning('操作已成功，刷新失败请重试');
    }
  }
  const columns: ProColumns<api.PayChannelConfig>[] = [
    {
      title: '渠道别名',
      dataIndex: 'alias',
      search: false,
      render: (_, row) => {
        const def = definitions.data?.find((d) => d.code === row.code);
        return (
          <>
            <img
              alt=""
              width={28}
              height={28}
              style={{ objectFit: 'contain', marginRight: 8, verticalAlign: 'middle' }}
              src={row.iconUrl || def?.defaultIcon}
            />
            {row.alias || def?.name || row.code}
          </>
        );
      },
    },
    {
      title: '渠道编码',
      dataIndex: 'code',
      render: (_, row) => (
        <AdminDetailLink
          value={row.code}
          onDetail={
            can(prefix + ':query')
              ? () =>
                  navigate('/trade/pay-channel/edit?id=' + encodeURIComponent(row.id) + '&view=1')
              : undefined
          }
        />
      ),
    },
    { title: '费率（%）', dataIndex: 'feeRate', search: false },
    { title: '状态', dataIndex: 'status', valueType: 'select', valueEnum: statusEnum },
    { title: '创建时间', dataIndex: 'createTime', search: false },
    { title: '编号', dataIndex: 'id', search: false },
    {
      title: '渠道配置',
      dataIndex: 'configConfigured',
      search: false,
      render: (_, row) =>
        definitions.data?.find((d) => d.code === row.code)?.fields.length === 0 &&
        !row.customFields.length
          ? '免配置'
          : row.configConfigured
            ? '已配置'
            : '未配置',
    },
    {
      title: '操作',
      valueType: 'option',
      width: 152,
      fixed: 'right',
      render: (_, row) => (
        <>
          {can(prefix + ':query') && can(prefix + ':update') && (
            <Button
              type="link"
              onClick={() => navigate('/trade/pay-channel/edit?id=' + encodeURIComponent(row.id))}
            >
              {LIST_ACTION.edit}
            </Button>
          )}
          {can(prefix + ':remove') && (
            <Popconfirm
              title="确认删除该渠道配置？"
              onConfirm={async () => {
                if (remove.isPending) return;
                try {
                  await remove.mutateAsync(row.id);
                  message.success('已删除');
                  await refresh();
                } catch (e) {
                  message.error(String(e));
                }
              }}
            >
              <Button type="link" danger disabled={remove.isPending}>
                {LIST_ACTION.remove}
              </Button>
            </Popconfirm>
          )}
        </>
      ),
    },
  ];
  if (!can(prefix + ':list')) return <Result status="403" title="没有支付渠道配置列表权限" />;
  return (
    <AdminListPage title="支付渠道配置">
      {(definitions.isError || rows.isError) && (
        <Alert
          type="error"
          title="列表读取失败"
          description={String(rows.error)}
          action={
            <Button onClick={() => (definitions.isError ? definitions.refetch() : rows.refetch())}>
              重试
            </Button>
          }
        />
      )}
      <AdminProTable
        fitContent
        workspaceColumns={{ defaultHidden: ['id'] }}
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="list-2"
        options={{ reload: false }}
        rowKey="id"
        columns={columns}
        dataSource={rows.data?.records ?? []}
        loading={rows.isFetching}
        toolBarRender={() => [
          <Button
            key="refresh"
            onClick={() => (definitions.isError ? definitions.refetch() : rows.refetch())}
          >
            刷新
          </Button>,
          can(prefix + ':create') && (
            <Button key="create" type="primary" onClick={() => navigate('/trade/pay-channel/edit')}>
              新增渠道配置
            </Button>
          ),
        ]}
        onSubmit={(v) => {
          const status =
            v.status === '0' || v.status === 0
              ? 0
              : v.status === '1' || v.status === 1
                ? 1
                : undefined;
          setFilters({
            code: typeof v.code === 'string' ? v.code : undefined,
            status,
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
      />
    </AdminListPage>
  );
}
