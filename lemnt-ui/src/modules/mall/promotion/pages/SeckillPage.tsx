import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { activityLifecycleTabs } from '../components/activityListPresentation';
import { useState } from 'react';

import { Alert, App, Button, Modal, Result } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/seckillApi';
import { SeckillConfigForm } from '../components/SeckillConfigForm';
import type { SeckillConfigFormValues } from '../components/SeckillConfigForm';
import { seckillActivityColumns } from '../components/seckillActivityColumns';
import { seckillConfigColumns } from '../components/seckillConfigColumns';
import type { SeckillActivity, SeckillActivityFilter, SeckillConfig } from '../types';

/** 秒杀时段管理，时间点使用每日 HH:mm:ss。 */
export function SeckillConfigPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const [filters, setFilters] = useAdminListState<{ name?: string; status?: 0 | 1 }>('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const [editor, setEditor] = useState<{ id: string | null; readOnly: boolean }>();
  const rows = useQuery({
    queryKey: ['seckill', 'configs', filters, page],
    queryFn: () => api.getSeckillConfigPage({ ...filters, ...page }),
    enabled: can('mall:promotion:list'),
  });
  const detail = useQuery<SeckillConfig>({
    queryKey: ['seckill', 'config', editor?.id],
    queryFn: () => api.getSeckillConfigDetail(editor?.id ?? ''),
    enabled: !!editor?.id && can('mall:promotion:query'),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: async (v: SeckillConfigFormValues) => {
      const { sliderPicUrlsText, ...rest } = v;
      const payload = api.configPayload({
        ...rest,
        sliderPicUrls: (sliderPicUrlsText ?? '')
          .split('\n')
          .map((url) => url.trim())
          .filter(Boolean),
      });
      if (editor?.id) {
        const result = await api.updateSeckillConfig(editor.id, payload);
        if (result.data !== true) throw Error('时段保存未确认');
      } else await api.createSeckillConfig(payload);
    },
  });
  const change = useMutation({
    mutationFn: async ({ id, remove }: { id: string; remove: boolean }) => {
      const result = remove
        ? await api.deleteSeckillConfig(id)
        : await api.updateSeckillConfigStatus(id, 1);
      if (result.data !== true) throw Error('时段操作未确认');
    },
  });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: ['seckill'] }, { throwOnError: true });
    } catch {
      message.warning('操作成功，刷新失败，请重新加载');
    }
  }
  async function mutate(id: string, remove: boolean) {
    if (change.isPending || !can(remove ? 'mall:promotion:delete' : 'mall:promotion:update'))
      return;
    try {
      await change.mutateAsync({ id, remove });
      message.success(remove ? '已删除' : '已关闭');
      await refresh();
    } catch (error) {
      message.error(String(error));
    }
  }
  const columns = seckillConfigColumns({
    can,
    closing: change.isPending,
    onOpen: (id, readOnly) => setEditor({ id, readOnly }),
    onChange: mutate,
  });
  if (!can('mall:promotion:list')) return <Result status="403" title="没有秒杀时段列表权限" />;
  const loaded = editor?.id ? detail.data : undefined;
  const editable =
    !editor?.readOnly &&
    (!loaded || loaded.status === 0) &&
    (editor?.id
      ? can('mall:promotion:update') && can('mall:promotion:query')
      : can('mall:promotion:create'));
  const initial: SeckillConfigFormValues = loaded
    ? {
        name: loaded.name,
        startTime: loaded.startTime,
        endTime: loaded.endTime,
        sliderPicUrlsText: loaded.sliderPicUrls.join('\n'),
        status: loaded.status,
      }
    : { name: '', startTime: '09:00:00', endTime: '10:00:00', sliderPicUrlsText: '', status: 0 };
  return (
    <AdminListPage title="秒杀时段">
      <AdminProTable<SeckillConfig>
        fitContent
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="main"
        loadError={
          rows.isError ? { description: String(rows.error), retry: rows.refetch } : undefined
        }
        options={{ reload: false }}
        rowKey="id"
        workspaceColumns={{ defaultHidden: ['id'] }}
        columns={columns}
        dataSource={rows.data?.records ?? []}
        loading={rows.isFetching}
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
        toolBarRender={() => [
          can('mall:promotion:create') && (
            <Button
              key="new"
              type="primary"
              onClick={() => setEditor({ id: null, readOnly: false })}
            >
              新增时段
            </Button>
          ),
          <Button key="refresh" onClick={() => rows.refetch()} loading={rows.isFetching}>
            刷新
          </Button>,
        ]}
      />
      {editor?.id && (!can('mall:promotion:query') || detail.isFetching || detail.isError) && (
        <Modal
          open
          title="查看秒杀时段"
          footer={null}
          width={640}
          className="admin-form-modal"
          onCancel={() => setEditor(undefined)}
        >
          {!can('mall:promotion:query') ? (
            <Result status="403" title="没有秒杀时段详情权限" />
          ) : detail.isError ? (
            <Alert
              type="error"
              title="详情读取失败"
              description={String(detail.error)}
              action={<Button onClick={() => detail.refetch()}>重试</Button>}
            />
          ) : (
            '正在读取详情…'
          )}
        </Modal>
      )}
      {editor &&
        (!editor.id ||
          (can('mall:promotion:query') && loaded && !detail.isFetching && !detail.isError)) && (
          <AdminModalForm<SeckillConfigFormValues>
            key={`${editor.id ?? 'new'}-${detail.dataUpdatedAt}`}
            open
            title={`${editable ? (editor.id ? '编辑' : '新增') : '查看'}秒杀时段`}
            width={640}
            description={editable ? '设置每日开放的秒杀时间范围与轮播图' : undefined}
            initialValues={initial}
            modalProps={{ destroyOnHidden: true, maskClosable: false, closable: !save.isPending }}
            onOpenChange={(open) => {
              if (!open && !save.isPending) setEditor(undefined);
            }}
            submitter={editable ? { submitButtonProps: { loading: save.isPending } } : false}
            onFinish={async (values) => {
              if (
                save.isPending ||
                !editable ||
                !can(editor.id ? 'mall:promotion:update' : 'mall:promotion:create')
              ) {
                message.error('没有秒杀时段保存权限');
                return false;
              }
              try {
                await save.mutateAsync(values);
                message.success('已保存');
                setEditor(undefined);
                await refresh();
                return true;
              } catch (error) {
                message.error(String(error));
                return false;
              }
            }}
          >
            <SeckillConfigForm readOnly={!editable} value={loaded} />
          </AdminModalForm>
        )}
    </AdminListPage>
  );
}

/** 秒杀活动管理，商品取自商品中心，价格低于原价由后端再次校验。 */
export function SeckillActivityPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const editPath = '/mall/promotion/seckill-activity/edit';
  const [filters, setFilters] = useAdminListState<
    Pick<SeckillActivityFilter, 'name' | 'lifecycle' | 'configId'>
  >('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const rows = useQuery({
    queryKey: ['seckill', 'activities', filters, page],
    queryFn: () => api.getSeckillActivityPage({ ...filters, ...page }),
    enabled: can('mall:promotion:list'),
  });
  const configs = useQuery({
    queryKey: ['seckill', 'config', 'options'],
    queryFn: api.getSeckillConfigList,
    enabled: can('mall:promotion:query'),
  });
  const change = useMutation({
    mutationFn: ({ id, remove }: { id: string; remove: boolean }) =>
      remove ? api.deleteSeckillActivity(id) : api.closeSeckillActivity(id),
  });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: ['seckill'] }, { throwOnError: true });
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
  const columns = seckillActivityColumns({
    can,
    closing: change.isPending,
    configs: configs.data ?? [],
    onOpen: (id, readOnly) =>
      navigate(`${editPath}?id=${encodeURIComponent(id)}${readOnly ? '&view=1' : ''}`),
    onChange: mutate,
  });
  if (!can('mall:promotion:list')) return <Result status="403" title="没有秒杀活动列表权限" />;
  return (
    <AdminListPage title="秒杀活动">
      <Alert
        type="info"
        title="生命周期按活动日期判断，进行中不代表当前正处于每日秒杀时段。"
        showIcon
      />
      {rows.isError && (
        <Alert
          type="error"
          title="活动读取失败"
          description={String(rows.error)}
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      )}
      <AdminProTable<SeckillActivity>
        fitContent
        workspaceColumns={{}}
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="list-2"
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
            configId: typeof v.configId === 'string' ? v.configId : undefined,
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
              新增秒杀活动
            </Button>
          ),
        ]}
      />
    </AdminListPage>
  );
}
