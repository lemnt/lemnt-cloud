import { MODES } from '../chargeModes';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useState } from 'react';
import {
  ProFormDigit,
  ProFormSelect,
  ProFormText,
  type ProColumns,
} from '@ant-design/pro-components';
import { Alert, App, Button, Popconfirm, Result } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/deliveryApi';

const TEMPLATE_EDIT_PATH = '/trade/delivery-templates/edit';

export function ExpressPage() {
  return <DeliveryPage template={false} />;
}

export function ExpressTemplatePage() {
  return <DeliveryPage template />;
}

/** 公司与模板分别查询；模板的编辑跳独立页，公司的编辑仍在弹窗内完成。 */
function DeliveryPage({ template }: { template: boolean }) {
  const { can } = usePermission(),
    { message } = App.useApp(),
    navigate = useNavigate(),
    cache = useQueryClient();
  const prefix = template ? 'trade:delivery-template' : 'trade:delivery-express';
  const title = template ? '运费模板' : '快递公司';
  const [filters, setFilters] = useAdminListState<{ name?: string; status?: number }>(
    'filters',
    {},
  );
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const [editor, setEditor] = useState<{ id: string | null; readOnly: boolean }>();
  const rows = useQuery<{ records: (api.Express | api.TemplateSummary)[]; total: number }>({
    queryKey: [prefix, filters, page],
    queryFn: () =>
      template
        ? api.getTemplates({ ...filters, ...page })
        : api.getExpresses({ ...filters, ...page }),
    enabled: can(prefix + ':list'),
  });
  const detail = useQuery<api.Express>({
    queryKey: [prefix, 'detail', editor?.id],
    queryFn: () => api.getExpress(editor?.id ?? ''),
    enabled: !template && !!editor?.id && can(prefix + ':query'),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: (values: api.ExpressValues) => api.saveExpress(editor?.id ?? null, values),
  });
  const remove = useMutation({
    mutationFn: (key: string) => (template ? api.deleteTemplate(key) : api.deleteExpress(key)),
  });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: [prefix] }, { throwOnError: true });
    } catch {
      message.warning('操作已成功，刷新失败请重试');
    }
  }
  const columns: ProColumns<api.Express | api.TemplateSummary>[] = [
    {
      title: template ? '模板名称' : '快递公司',
      dataIndex: 'name',
      render: (_, row) => (
        <AdminEntityCell
          title={row.name}
          onDetail={
            can(prefix + ':query')
              ? () =>
                  template
                    ? navigate(`${TEMPLATE_EDIT_PATH}?id=${row.id}&view=1`)
                    : setEditor({ id: row.id, readOnly: true })
              : undefined
          }
          description={'编号：' + row.id}
          image={'logo' in row ? (row.logo ?? null) : undefined}
          compact
        />
      ),
    },
    ...(template
      ? [
          {
            title: '计费方式',
            dataIndex: 'chargeMode',
            valueEnum: Object.fromEntries(
              Object.entries(MODES).map(([id, mode]) => [id, mode.label]),
            ),
            search: false,
          },
        ]
      : [
          { title: '快递编码', dataIndex: 'code', search: false },
          { title: '排序', dataIndex: 'sort', search: false },
          {
            title: '状态',
            dataIndex: 'status',
            valueType: 'select' as const,
            valueEnum: {
              0: { text: '启用', status: 'Success' },
              1: { text: '停用', status: 'Default' },
            },
          },
        ]),
    ...(template ? [{ title: '排序', dataIndex: 'sort', search: false }] : []),
    {
      title: '操作',
      valueType: 'option',
      render: (_, row) => (
        <>
          {template ? (
            <>
              {can(prefix + ':query') && can(prefix + ':update') && (
                <Button type="link" onClick={() => navigate(`${TEMPLATE_EDIT_PATH}?id=${row.id}`)}>
                  {LIST_ACTION.edit}
                </Button>
              )}
            </>
          ) : (
            <>
              {can(prefix + ':query') && can(prefix + ':update') && (
                <Button type="link" onClick={() => setEditor({ id: row.id, readOnly: false })}>
                  {LIST_ACTION.edit}
                </Button>
              )}
            </>
          )}
          {can(prefix + ':delete') && (
            <Popconfirm
              title={`确认删除${title}？`}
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
  if (!can(prefix + ':list')) return <Result status="403" title={`没有${title}列表权限`} />;
  const initial: api.ExpressValues | undefined = editor?.id
    ? detail.data
    : { code: '', name: '', sort: 0, status: 0 };
  return (
    <AdminListPage title={title}>
      {rows.isError && (
        <Alert
          type="error"
          title="列表读取失败"
          description={String(rows.error)}
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      )}
      <AdminProTable
        fitContent
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="main"
        options={{ reload: false }}
        rowKey="id"
        columns={columns}
        dataSource={rows.data?.records ?? []}
        loading={rows.isFetching}
        toolBarRender={() => [
          <Button key="refresh" onClick={() => rows.refetch()}>
            刷新
          </Button>,
          can(prefix + ':create') && (
            <Button
              key="create"
              type="primary"
              onClick={() =>
                template ? navigate(TEMPLATE_EDIT_PATH) : setEditor({ id: null, readOnly: false })
              }
            >
              新增{title}
            </Button>
          ),
        ]}
        onSubmit={(v) => {
          setFilters({
            name: typeof v.name === 'string' ? v.name : undefined,
            status:
              v.status === '0' || v.status === 0
                ? 0
                : v.status === '1' || v.status === 1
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
      {!template && editor?.id && detail.isFetching && (
        <Alert
          type="info"
          title="正在读取详情…"
          action={<Button onClick={() => setEditor(undefined)}>取消</Button>}
        />
      )}
      {!template && editor?.id && detail.isError && (
        <Alert
          type="error"
          title="详情读取失败，未打开编辑表单"
          action={
            <>
              <Button onClick={() => detail.refetch()}>重试</Button>
              <Button onClick={() => setEditor(undefined)}>取消</Button>
            </>
          }
        />
      )}
      {!template &&
        editor &&
        initial &&
        (!editor.id || (detail.isSuccess && !detail.isFetching)) && (
          <AdminModalForm<api.ExpressValues>
            key={`${editor.id ?? 'new'}-${editor.readOnly}`}
            title={`${editor.readOnly ? '查看' : editor.id ? '编辑' : '新增'}${title}`}
            open
            width={640}
            initialValues={initial}
            disabled={editor.readOnly || save.isPending}
            submitter={
              editor.readOnly
                ? false
                : {
                    submitButtonProps: { loading: save.isPending },
                    resetButtonProps: { disabled: save.isPending },
                  }
            }
            modalProps={{ maskClosable: false, closable: !save.isPending }}
            onOpenChange={(open) => {
              if (!open && !save.isPending) setEditor(undefined);
            }}
            onFinish={async (values) => {
              if (
                save.isPending ||
                editor.readOnly ||
                !can(prefix + (editor.id ? ':update' : ':create'))
              )
                return false;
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
              label="名称"
              rules={[{ required: true, whitespace: true, max: 100 }]}
            />
            <ProFormDigit
              name="sort"
              label="排序"
              min={0}
              max={2147483647}
              fieldProps={{ precision: 0 }}
              rules={[{ required: true }]}
            />
            <ProFormText
              name="code"
              label="快递编码"
              rules={[{ required: true, whitespace: true, max: 40 }]}
            />
            <ProFormText name="logo" label="图标地址" rules={[{ max: 500 }]} />
            <ProFormSelect
              name="status"
              label="状态"
              options={[
                { label: '启用', value: 0 },
                { label: '停用', value: 1 },
              ]}
              rules={[{ required: true }]}
            />
          </AdminModalForm>
        )}
    </AdminListPage>
  );
}
