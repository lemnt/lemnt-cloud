import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { rechargeStatusEnum, transactionStatusTabs } from '../paymentPresentation';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useState } from 'react';
import { ProFormText, ProFormSelect, type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Popconfirm, Result } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/rechargeApi';

const statusEnum = { 0: '启用', 1: '停用' } as const;

/** 充值套餐管理。 */
export function RechargePackagePage() {
  const { can } = usePermission(),
    { message } = App.useApp(),
    cache = useQueryClient();
  const prefix = 'trade:recharge-package';
  const [filters, setFilters] = useAdminListState<{ name?: string; status?: 0 | 1 }>('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const [editor, setEditor] = useState<{ id: string | null }>();
  const rows = useQuery({
    queryKey: [prefix, filters, page],
    queryFn: () => api.getRechargePackages({ ...filters, ...page }),
    enabled: can(prefix + ':list'),
  });
  const detail = useQuery({
    queryKey: [prefix, 'detail', editor?.id],
    queryFn: () => api.getRechargePackage(editor?.id ?? ''),
    enabled: !!editor?.id && can(prefix + ':query'),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: (values: api.RechargePackageValues) =>
      api.saveRechargePackage(editor?.id ?? null, values),
  });
  const remove = useMutation({ mutationFn: (key: string) => api.deleteRechargePackage(key) });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: [prefix] }, { throwOnError: true });
    } catch {
      message.warning('操作已成功，刷新失败请重试');
    }
  }
  const columns: ProColumns<api.RechargePackage>[] = [
    {
      title: '套餐名称',
      width: 252,
      dataIndex: 'name',
      render: (_, row) => <AdminEntityCell title={row.name} description={row.id} multiline />,
    },
    { title: '支付金额', width: 126, dataIndex: 'payPrice', search: false },
    { title: '赠送金额', width: 126, dataIndex: 'bonusPrice', search: false },
    { title: '状态', width: 100, dataIndex: 'status', valueType: 'select', valueEnum: statusEnum },
    { title: '创建时间', width: 170, dataIndex: 'createTime', search: false },
    { title: '套餐编号', width: 182, dataIndex: 'id', search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 138,
      fixed: 'right',
      render: (_, row) => (
        <>
          {can(prefix + ':query') && can(prefix + ':update') && (
            <Button type="link" onClick={() => setEditor({ id: row.id })}>
              {LIST_ACTION.edit}
            </Button>
          )}
          {can(prefix + ':remove') && (
            <Popconfirm
              title="确认删除该充值套餐？"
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
  if (!can(prefix + ':list')) return <Result status="403" title="没有充值套餐列表权限" />;
  const initial = editor?.id
    ? detail.data
    : { name: '', payPrice: '100.00', bonusPrice: '0.00', status: 0 };
  return (
    <AdminListPage title="充值套餐">
      <AdminProTable
        fitContent
        loadError={
          rows.isError
            ? {
                title: '列表读取失败',
                description: String(rows.error),
                retry: () => rows.refetch(),
              }
            : undefined
        }
        workspaceColumns={{ defaultHidden: ['id'] }}
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="main"
        options={{ reload: false }}
        rowKey="id"
        columns={columns}
        dataSource={rows.isError ? [] : (rows.data?.records ?? [])}
        loading={rows.isFetching}

        toolBarRender={() => [
          <Button key="refresh" onClick={() => rows.refetch()}>
            刷新
          </Button>,
          can(prefix + ':create') && (
            <Button key="create" type="primary" onClick={() => setEditor({ id: null })}>
              新增充值套餐
            </Button>
          ),
        ]}
        onSubmit={(v) => {
          setFilters({
            name: typeof v.name === 'string' ? v.name : undefined,
            status:
              v.status === 0 || v.status === '0'
                ? 0
                : v.status === 1 || v.status === '1'
                  ? 1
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
      />
      {editor?.id && detail.isError && (
        <Alert
          type="error"
          title="充值套餐详情读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => void detail.refetch()}>重试</Button>}
        />
      )}
      {editor?.id && detail.isFetching && <Alert type="info" title="正在读取充值套餐详情…" />}
      {editor && initial && (!editor.id || (detail.isSuccess && !detail.isFetching)) && (
        <AdminModalForm<api.RechargePackageValues>
          key={editor.id ?? 'new'}
          title={`${editor.id ? '编辑' : '新增'}充值套餐`}
          open
          initialValues={initial as api.RechargePackageValues}
          disabled={save.isPending}
          submitter={{ submitButtonProps: { loading: save.isPending } }}
          modalProps={{ maskClosable: false, closable: !save.isPending }}
          onOpenChange={(open) => {
            if (!open && !save.isPending) setEditor(undefined);
          }}
          onFinish={async (values) => {
            if (save.isPending || !can(prefix + (editor.id ? ':update' : ':create'))) return false;
            try {
              await save.mutateAsync(values);
              message.success('已保存');
              setEditor(undefined);
              await refresh();
              return true;
            } catch (e) {
              message.error(String(e));
              return false;
            }
          }}
        >
          <ProFormText
            name="name"
            label="套餐名"
            rules={[{ required: true, whitespace: true, max: 64 }]}
          />
          <ProFormText
            name="payPrice"
            label="支付金额（元）"
            rules={[
              { required: true, whitespace: true },
              { pattern: /^\d{1,9}(\.\d{1,2})?$/, message: '最多两位小数' },
            ]}
          />
          <ProFormText
            name="bonusPrice"
            label="赠送金额（元）"
            rules={[
              { required: true, whitespace: true },
              { pattern: /^\d{1,9}(\.\d{1,2})?$/, message: '最多两位小数' },
            ]}
          />
          <ProFormSelect
            name="status"
            label="状态"
            options={[
              { value: 0, label: '启用' },
              { value: 1, label: '停用' },
            ]}
            rules={[{ required: true }]}
          />
        </AdminModalForm>
      )}
    </AdminListPage>
  );
}

/** 充值单：查看充值、确认历史单及管理原路退款。 */
export function WalletRechargePage() {
  const { can } = usePermission(),
    { message } = App.useApp(),
    cache = useQueryClient();
  const prefix = 'trade:wallet-recharge';
  const [filters, setFilters] = useAdminListState<{
    memberId?: string;
    status?: api.RechargeStatus;
  }>('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const summary = useQuery({
    queryKey: [prefix, 'summary'],
    queryFn: api.getWalletRechargeSummary,
    enabled: can(prefix + ':list'),
  });
  const rows = useQuery({
    queryKey: [prefix, filters, page],
    queryFn: () => api.getWalletRecharges({ ...filters, ...page }),
    enabled: can(prefix + ':list'),
  });
  const confirm = useMutation({ mutationFn: (no: string) => api.confirmWalletRecharge(no) });
  const refund = useMutation({ mutationFn: (no: string) => api.refundWalletRecharge(no) });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: [prefix] }, { throwOnError: true });
    } catch {
      message.warning('操作已成功，刷新失败请重试');
    }
  }
  const columns: ProColumns<api.WalletRecharge>[] = [
    {
      title: '充值单号',
      width: 208,
      dataIndex: 'rechargeNo',
      search: false,
      render: (_, row) => <BusinessDetailLink target="recharge" value={row.rechargeNo} />,
    },
    {
      title: '会员编号',
      width: 182,
      dataIndex: 'memberId',
      render: (_, row) => <BusinessDetailLink target="member" value={row.memberId} />,
    },
    { title: '支付金额', width: 120, dataIndex: 'payPrice', search: false },
    { title: '到账金额', width: 120, dataIndex: 'totalPrice', search: false },
    {
      title: '状态',
      width: 102,
      dataIndex: 'status',
      search: false,
      valueEnum: rechargeStatusEnum,
    },
    { title: '到账时间', width: 165, dataIndex: 'paidTime', search: false },
    { title: '赠送金额', width: 100, dataIndex: 'bonusPrice', search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 150,
      fixed: 'right',
      render: (_, row) => (
        <>
          {can(prefix + ':confirm') && row.status === 'PENDING' && row.channelCode !== 'WECHAT' && (
            <Popconfirm
              title="确认该充值单已到账？"
              onConfirm={async () => {
                if (confirm.isPending) return;
                try {
                  await confirm.mutateAsync(row.rechargeNo);
                  message.success('已确认到账');
                  await refresh();
                } catch (e) {
                  message.error(String(e));
                }
              }}
            >
              <Button type="link" disabled={confirm.isPending}>
                确认到账
              </Button>
            </Popconfirm>
          )}
          {can(prefix + ':refund') && (row.status === 'PAID' || row.status === 'REFUNDING') && (
            <Popconfirm
              title="确认退款并从钱包扣回到账金额？"
              onConfirm={async () => {
                if (refund.isPending) return;
                try {
                  const result = await refund.mutateAsync(row.rechargeNo);
                  if (result.status === 'REFUNDED') message.success('已退款');
                  else if (result.status === 'REFUNDING') message.info('退款处理中');
                  else message.warning('微信退款未成功，已释放冻结余额');
                  await refresh();
                } catch (e) {
                  message.error(String(e));
                }
              }}
            >
              <Button type="link" danger disabled={refund.isPending}>
                {row.status === 'REFUNDING' ? '查询或重试退款' : '退款'}
              </Button>
            </Popconfirm>
          )}
        </>
      ),
    },
  ];
  if (!can(prefix + ':list')) return <Result status="403" title="没有充值单列表权限" />;
  return (
    <AdminListPage title="充值单">
      {summary.isError ? (
        <Alert
          type="error"
          title="充值统计读取失败"
          action={<Button onClick={() => summary.refetch()}>重试</Button>}
        />
      ) : (
        <p>累计充值实付（退款前）：{summary.data == null ? '加载中…' : '¥' + summary.data}</p>
      )}
      <AdminProTable
        fitContent
        loadError={
          rows.isError
            ? {
                title: '列表读取失败',
                description: String(rows.error),
                retry: () => rows.refetch(),
              }
            : undefined
        }
        workspaceColumns={{ defaultHidden: ['bonusPrice'] }}
        statusTabs={transactionStatusTabs(rechargeStatusEnum, filters.status, (status) => {
          setFilters((current) => ({ ...current, status }));
          setPage((current) => ({ ...current, pageNum: 1 }));
        })}
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="list-2"
        options={{ reload: false }}
        rowKey="id"
        columns={columns}
        dataSource={rows.isError ? [] : (rows.data?.records ?? [])}
        loading={rows.isFetching}

        toolBarRender={() => [
          <Button key="refresh" onClick={() => rows.refetch()}>
            刷新
          </Button>,
        ]}
        onSubmit={(v) => {
          setFilters({
            memberId: typeof v.memberId === 'string' ? v.memberId : undefined,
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
      />
    </AdminListPage>
  );
}
