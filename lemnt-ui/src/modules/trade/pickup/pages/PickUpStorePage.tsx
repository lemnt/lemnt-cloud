import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { AdminDetailLink } from '@/shared/components/AdminDetailLink';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useState } from 'react';
import { ProFormText, type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Card, Input, Popconfirm, Result, Space } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/pickUpApi';
import type { PickUpOrder, PickUpStore } from '../api/pickUpApi';

/** 自提门店、店员绑定与核销工作台。 */
export function PickUpStorePage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [filter, setFilter] = useAdminListState<{ name?: string; status?: number }>('filter', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const [bind, setBind] = useState<{ id: string; value: string }>();
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<PickUpOrder>();
  const [assign, setAssign] = useState({ orderNo: '', storeId: '' });
  const stores = useQuery({
    queryKey: ['pickup', 'stores', 'page', filter, page],
    queryFn: () => api.getStores({ ...filter, ...page }),
    enabled: can('trade:pick-up-store:list'),
  });
  const bindMutation = useMutation({
    mutationFn: () =>
      api.bindStore(
        bind!.id,
        bind!.value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      ),
  });
  const remove = useMutation({ mutationFn: api.deleteStore });
  const previewMutation = useMutation({ mutationFn: () => api.previewPickUp(code) });
  const verifyMutation = useMutation({ mutationFn: () => api.verifyPickUp(code) });
  const assignMutation = useMutation({
    mutationFn: () => api.assignPickUp(assign.orderNo.trim(), assign.storeId.trim()),
  });
  async function refresh() {
    await cache.invalidateQueries({ queryKey: ['pickup', 'stores'] });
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
      width: 170,
      ellipsis: true,
      render: (_, row) => (
        <AdminDetailLink
          value={row.name}
          onDetail={
            can('trade:pick-up-store:query')
              ? () =>
                  navigate('/trade/pick-up-store/edit?id=' + encodeURIComponent(row.id) + '&view=1')
              : undefined
          }
        />
      ),
    },
    { title: '联系电话', dataIndex: 'phone', search: false },
    { title: '地址', dataIndex: 'detailAddress', search: false, width: 240, ellipsis: true },
    {
      title: '营业时间',
      dataIndex: 'openingTime',
      search: false,
      render: (_, row) => `${row.openingTime} - ${row.closingTime}`,
    },
    {
      title: '核销店员',
      dataIndex: 'verifyUserIds',
      search: false,
      render: (_, row) => row.verifyUserIds.join('、') || '未绑定',
    },
    {
      title: '状态',
      dataIndex: 'status',
      valueType: 'select',
      valueEnum: { 0: { text: '开启', status: 'Success' }, 1: { text: '关闭', status: 'Default' } },
    },
    { title: '门店编号', dataIndex: 'id', search: false },
    {
      title: '操作',
      valueType: 'option',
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
            onClick={() => setBind({ id: row.id, value: row.verifyUserIds.join(',') })}
          >
            {LIST_ACTION.bindClerks}
          </Button>
        ),
        can('trade:pick-up-store:delete') && (
          <Popconfirm
            key="delete"
            title="确认删除门店？"
            onConfirm={async () => {
              try {
                await remove.mutateAsync(row.id);
                message.success('已删除');
                await refresh();
              } catch (error) {
                message.error(String(error));
              }
            }}
          >
            <Button type="link" danger>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];
  return (
    <AdminListPage title="自提门店">
      {stores.isError && (
        <Alert type="error" title="门店读取失败" description={String(stores.error)} />
      )}
      <AdminProTable<PickUpStore>
        knownTotal={stores.isSuccess && !stores.isFetching ? stores.data?.total : undefined}
        rememberContext="main"
        rowKey="id"
        options={{ reload: false }}
        columns={columns}
        dataSource={stores.data?.records ?? []}
        loading={stores.isFetching}
        onSubmit={(value) => {
          setFilter({
            name: typeof value.name === 'string' ? value.name : undefined,
            status: typeof value.status === 'number' ? value.status : undefined,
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
      <Card title="自提核销" style={{ marginTop: 16 }}>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Space>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="8位核销码"
              maxLength={8}
            />
            <Button
              onClick={async () => {
                try {
                  setPreview(await previewMutation.mutateAsync());
                } catch (error) {
                  message.error(String(error));
                }
              }}
              loading={previewMutation.isPending}
            >
              查询
            </Button>
            <Button
              type="primary"
              disabled={!can('trade:fulfillment:update')}
              onClick={async () => {
                try {
                  const value = await verifyMutation.mutateAsync();
                  setPreview(value);
                  message.success('核销成功');
                } catch (error) {
                  message.error(String(error));
                }
              }}
              loading={verifyMutation.isPending}
            >
              确认核销
            </Button>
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
      <Card title="设置自提订单" style={{ marginTop: 16 }}>
        <Space>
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
            disabled={!can('trade:fulfillment:update')}
            onClick={async () => {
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
      <AdminModalForm<{ verifyUserIds: string }>
        open={!!bind}
        title="绑定核销店员"
        initialValues={{ verifyUserIds: bind?.value ?? '' }}
        modalProps={{ destroyOnHidden: true }}
        onOpenChange={(open) => {
          if (!open) setBind(undefined);
        }}
        submitter={{ submitButtonProps: { loading: bindMutation.isPending } }}
        onFinish={async () => {
          try {
            await bindMutation.mutateAsync();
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
        <ProFormText name="verifyUserIds" label="管理员编号（逗号分隔）" />
      </AdminModalForm>
    </AdminListPage>
  );
}
