import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useState } from 'react';
import { ProFormText, type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Card, Input, Popconfirm, Result, Space, Tooltip } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/pickUpApi';
import type { PickUpOrder, PickUpStore } from '../api/pickUpApi';
import { parseClerkIds } from '../components/PickUpStoreForm';
import { canVerifyPreview } from './PickUpVerifyPage';

/** 自提门店、店员绑定与核销工作台。 */
export function PickUpStorePage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [filter, setFilter] = useAdminListState<{ name?: string; status?: number }>('filter', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const [bind, setBind] = useState<{ id: string; name: string; value: string }>();
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<PickUpOrder>();
  const [assign, setAssign] = useState({ orderNo: '', storeId: '' });
  const stores = useQuery({
    queryKey: ['pickup', 'stores', 'page', filter, page],
    queryFn: () => api.getStores({ ...filter, ...page }),
    enabled: can('trade:pick-up-store:list'),
  });
  const bindMutation = useMutation({
    mutationFn: ({ id, verifyUserIds }: { id: string; verifyUserIds: string }) =>
      api.bindStore(id, parseClerkIds(verifyUserIds)),
  });
  const remove = useMutation({ mutationFn: api.deleteStore });
  const previewMutation = useMutation({ mutationFn: api.previewPickUp });
  const verifyMutation = useMutation({ mutationFn: api.verifyPickUp });
  const verifyBusy = previewMutation.isPending || verifyMutation.isPending;
  const assignMutation = useMutation({
    mutationFn: () => api.assignPickUp(assign.orderNo.trim(), assign.storeId.trim()),
  });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: ['pickup', 'stores'] }, { throwOnError: true });
    } catch {
      message.warning('操作成功，刷新失败，请重新加载');
    }
  }
  if (!can('trade:pick-up-store:list')) {
    return (
      <AdminListPage title="自提门店">
        <Result status="403" title="没有自提门店权限" />
      </AdminListPage>
    );
  }
  const columns: ProColumns<PickUpStore>[] = [
    {
      title: '门店名称',
      dataIndex: 'name',
      width: 228,
      render: (_, row) => (
        <AdminEntityCell
          title={row.name}
          description={`门店编号：${row.id}`}
          image={row.logo}
          compact
          onDetail={
            can('trade:pick-up-store:query')
              ? () =>
                  navigate('/trade/pick-up-store/edit?id=' + encodeURIComponent(row.id) + '&view=1')
              : undefined
          }
        />
      ),
    },
    { title: '联系电话', dataIndex: 'phone', search: false, width: 128 },
    { title: '地址', dataIndex: 'detailAddress', search: false, width: 186, ellipsis: true },
    {
      title: '营业时间',
      dataIndex: 'openingTime',
      search: false,
      width: 140,
      render: (_, row) => (
        <Space orientation="vertical" size={0}>
          <span>{row.openingTime}</span>
          <span>至 {row.closingTime}</span>
        </Space>
      ),
    },
    {
      title: '核销店员',
      dataIndex: 'verifyUserIds',
      search: false,
      width: 100,
      render: (_, row) =>
        row.verifyUserIds.length ? (
          <Tooltip title={row.verifyUserIds.join('、')}>{row.verifyUserIds.length} 人</Tooltip>
        ) : (
          '未绑定'
        ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 86,
      valueType: 'select',
      valueEnum: { 0: { text: '开启', status: 'Success' }, 1: { text: '关闭', status: 'Default' } },
    },
    { title: '门店编号', dataIndex: 'id', width: 180, search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 184,
      fixed: 'right',
      render: (_, row) => [
        can('trade:pick-up-store:update') && can('trade:pick-up-store:query') && (
          <Button
            key="edit"
            type="link"
            onClick={() => navigate(`/trade/pick-up-store/edit?id=${encodeURIComponent(row.id)}`)}
          >
            {LIST_ACTION.edit}
          </Button>
        ),
        can('trade:pick-up-store:update') && (
          <Button
            key="bind"
            type="link"
            onClick={() =>
              setBind({ id: row.id, name: row.name, value: row.verifyUserIds.join(',') })
            }
          >
            {LIST_ACTION.bindClerks}
          </Button>
        ),
        can('trade:pick-up-store:delete') && (
          <Popconfirm
            key="delete"
            title="确认删除门店？"
            onConfirm={async () => {
              if (!can('trade:pick-up-store:delete') || remove.isPending) return;
              try {
                await remove.mutateAsync(row.id);
                message.success('已删除');
                await refresh();
              } catch (error) {
                message.error(String(error));
              }
            }}
          >
            <Button type="link" danger disabled={remove.isPending}>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];
  return (
    <AdminListPage title="自提门店">
      <AdminProTable<PickUpStore>
        fitContent
        knownTotal={stores.isSuccess && !stores.isFetching ? stores.data?.total : undefined}
        rememberContext="main"
        rowKey="id"
        loadError={
          stores.isError ? { description: String(stores.error), retry: stores.refetch } : undefined
        }
        options={{ reload: false }}
        workspaceColumns={{ defaultHidden: ['id'] }}
        columns={columns}
        dataSource={stores.data?.records ?? []}
        loading={stores.isFetching}
        onSubmit={(value) => {
          setFilter({
            name: typeof value.name === 'string' ? value.name.trim() || undefined : undefined,
            status:
              value.status === 0 || value.status === '0'
                ? 0
                : value.status === 1 || value.status === '1'
                  ? 1
                  : undefined,
          });
          setPage({ ...page, pageNum: 1 });
        }}
        onReset={() => {
          setFilter({});
          setPage({ ...page, pageNum: 1 });
        }}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: stores.data?.total ?? 0,
          onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
        }}
        toolBarRender={() => [
          can('trade:pick-up-store:create') && (
            <Button key="new" type="primary" onClick={() => navigate('/trade/pick-up-store/edit')}>
              新增门店
            </Button>
          ),
          <Button key="refresh" onClick={() => stores.refetch()} loading={stores.isFetching}>
            刷新
          </Button>,
        ]}
      />
      {can('trade:fulfillment:query') && (
        <Card title="自提核销" style={{ marginTop: 16 }}>
          <Space orientation="vertical" style={{ width: '100%' }}>
            <Space wrap>
              <Input
                value={code}
                disabled={verifyBusy}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, ''));
                  setPreview(undefined);
                }}
                placeholder="8位核销码"
                maxLength={8}
              />
              <Button
                onClick={async () => {
                  if (verifyBusy || !can('trade:fulfillment:query') || !/^\d{8}$/.test(code))
                    return;
                  setPreview(undefined);
                  try {
                    const value = await previewMutation.mutateAsync(code);
                    if (value.verifyCode !== code) throw Error('返回核销码与查询不一致');
                    setPreview(value);
                  } catch (error) {
                    message.error(String(error));
                  }
                }}
                disabled={verifyBusy || !/^\d{8}$/.test(code)}
                loading={previewMutation.isPending}
              >
                查询
              </Button>
              <Popconfirm
                title={`确认核销订单 ${preview?.orderNo ?? ''}？`}
                description="核销后立即完成订单，不可撤销。"
                disabled={
                  !can('trade:fulfillment:update') || verifyBusy || !canVerifyPreview(code, preview)
                }
                onConfirm={async () => {
                  if (
                    verifyBusy ||
                    !can('trade:fulfillment:query') ||
                    !can('trade:fulfillment:update') ||
                    !canVerifyPreview(code, preview)
                  )
                    return;
                  try {
                    const value = await verifyMutation.mutateAsync(code);
                    if (
                      value.status !== 'COMPLETED' ||
                      value.orderNo !== preview?.orderNo ||
                      value.verifyCode !== code
                    ) {
                      throw Error('核销未确认，请重新查询订单');
                    }
                    setPreview(value);
                    message.success('核销成功');
                  } catch (error) {
                    setPreview(undefined);
                    message.error(String(error));
                  }
                }}
              >
                <Button
                  type="primary"
                  danger
                  disabled={
                    !can('trade:fulfillment:update') ||
                    verifyBusy ||
                    !canVerifyPreview(code, preview)
                  }
                  loading={verifyMutation.isPending}
                >
                  确认核销
                </Button>
              </Popconfirm>
            </Space>
            {preview && (
              <Alert
                type={preview.status === 'COMPLETED' ? 'success' : 'info'}
                title={`订单 ${preview.orderNo} · ${preview.status}`}
                description={`${preview.storeName || ''} ${preview.storeAddress || ''}`}
              />
            )}
          </Space>
        </Card>
      )}
      {can('trade:fulfillment:update') && (
        <Card title="设置自提订单" style={{ marginTop: 16 }}>
          <Space wrap>
            <Input
              value={assign.orderNo}
              onChange={(event) => setAssign({ ...assign, orderNo: event.target.value })}
              placeholder="订单编号"
            />
            <Input
              value={assign.storeId}
              onChange={(event) => setAssign({ ...assign, storeId: event.target.value })}
              placeholder="门店编号"
            />
            <Button
              type="primary"
              disabled={
                assignMutation.isPending || !assign.orderNo.trim() || !assign.storeId.trim()
              }
              onClick={async () => {
                if (assignMutation.isPending || !can('trade:fulfillment:update')) return;
                try {
                  await assignMutation.mutateAsync();
                  message.success('已设置为自提');
                } catch (error) {
                  message.error(String(error));
                }
              }}
              loading={assignMutation.isPending}
            >
              设置自提
            </Button>
          </Space>
        </Card>
      )}
      <AdminModalForm<{ verifyUserIds: string }>
        key={bind?.id ?? 'closed'}
        open={!!bind}
        title="绑定核销店员"
        description={bind ? `门店：${bind.name}（${bind.id}）` : undefined}
        width={520}
        initialValues={{ verifyUserIds: bind?.value ?? '' }}
        modalProps={{
          destroyOnHidden: true,
          maskClosable: false,
          closable: !bindMutation.isPending,
        }}
        onOpenChange={(open) => {
          if (!open && !bindMutation.isPending) setBind(undefined);
        }}
        submitter={{
          submitButtonProps: { loading: bindMutation.isPending },
          resetButtonProps: { disabled: bindMutation.isPending },
        }}
        onFinish={async ({ verifyUserIds }) => {
          if (!bind || !can('trade:pick-up-store:update') || bindMutation.isPending) return false;
          try {
            await bindMutation.mutateAsync({ id: bind.id, verifyUserIds });
            message.success('已绑定');
            setBind(undefined);
            await refresh();
            return true;
          } catch (error) {
            message.error(String(error));
            return false;
          }
        }}
      >
        <ProFormText
          name="verifyUserIds"
          label="管理员编号"
          extra="最多20人，多个管理员编号以英文逗号分隔；清空后保存将解除全部核销店员绑定。"
          rules={[
            {
              validator: (_, value: string | undefined) => {
                try {
                  parseClerkIds(value);
                  return Promise.resolve();
                } catch (error) {
                  return Promise.reject(error);
                }
              },
            },
          ]}
        />
      </AdminModalForm>
    </AdminListPage>
  );
}
