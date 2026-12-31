import { SharedImageUrlInput } from '@/shared/commerceImages/SharedImagePicker';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { activityStatusTabs } from '../components/activityListPresentation';
import { LIST_ACTION } from '@/shared/components/listActions';
import { DiyLinkInput } from '../components/diy/DiyLinkInput';
import { safeDiyLink, safeDiyImageUrl } from '../components/diy/diyDocument';
import { useState } from 'react';
import {
  ProForm,
  ProFormText,
  ProFormTextArea,
  ProFormSelect,
  ProFormDigit,
  type ProColumns,
} from '@ant-design/pro-components';
import { Alert, App, Button, Descriptions, Image, Modal, Popconfirm, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/bannerApi';
import type { Banner, BannerFilter, BannerSave } from '../types';

const POSITIONS = {
  1: { text: '首页' },
  2: { text: '秒杀活动页' },
  3: { text: '拼团/砍价页' },
  4: { text: '限时折扣页' },
  5: { text: '满减送页' },
};

/** 轮播图按位置管理，点击量只读展示。 */
export function BannerPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const [filters, setFilters] = useAdminListState<
    Pick<BannerFilter, 'title' | 'status' | 'position'>
  >('filters', {});
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const [editor, setEditor] = useState<{ id: string | null; readOnly: boolean }>();
  const rows = useQuery({
    queryKey: ['banner', 'page', filters, page],
    queryFn: () => api.getBannerPage({ ...filters, ...page }),
    enabled: can('mall:promotion:list'),
  });
  const detail = useQuery<Banner>({
    queryKey: ['banner', 'detail', editor?.id],
    queryFn: async () => {
      const value = await api.getBanner(editor?.id ?? '');
      if (value.id !== editor?.id) throw Error('返回的轮播图编号不匹配');
      return value;
    },
    enabled: !!editor?.id && can('mall:promotion:query'),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: async (value: BannerSave) => {
      if (editor?.id) await api.updateBanner(editor.id, value);
      else await api.createBanner(value);
    },
  });
  const remove = useMutation({ mutationFn: (id: string) => api.deleteBanner(id) });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: ['banner'] }, { throwOnError: true });
    } catch {
      message.warning('操作成功，刷新失败，请重新加载');
    }
  }
  async function destroy(id: string) {
    try {
      await remove.mutateAsync(id);
      message.success('已删除');
      await refresh();
    } catch (error) {
      message.error(String(error));
    }
  }
  const columns: ProColumns<Banner>[] = [
    {
      title: '轮播图标题',
      width: 260,
      dataIndex: 'title',
      render: (_, row) => (
        <AdminEntityCell
          title={row.title}
          multiline
          onDetail={
            can('mall:promotion:query')
              ? () => setEditor({ id: row.id, readOnly: true })
              : undefined
          }
          description={`编号：${row.id}`}
          image={safeDiyImageUrl(row.picUrl) ? row.picUrl : null}
        />
      ),
    },
    {
      title: '投放位置',
      width: 130,
      dataIndex: 'position',
      valueType: 'select',
      valueEnum: POSITIONS,
      initialValue: filters.position,
    },
    {
      title: '跳转链接',
      width: 250,
      dataIndex: 'url',
      search: false,
      ellipsis: true,
      render: (_, row) =>
        /^https?:\/\//i.test(row.url) ? (
          <a href={row.url} target="_blank" rel="noreferrer">
            {row.url}
          </a>
        ) : (
          row.url
        ),
    },
    { title: '点击量', width: 90, dataIndex: 'browseCount', search: false },
    { title: '排序', width: 80, dataIndex: 'sort', search: false },
    {
      title: '状态',
      width: 100,
      dataIndex: 'status',
      search: false,
      valueType: 'select',
      valueEnum: { 0: { text: '开启', status: 'Success' }, 1: { text: '关闭', status: 'Default' } },
    },
    {
      title: '操作',
      valueType: 'option',
      width: 138,
      fixed: 'right',
      render: (_, row) => [
        can('mall:promotion:update') && can('mall:promotion:query') && (
          <Button key="edit" type="link" onClick={() => setEditor({ id: row.id, readOnly: false })}>
            {LIST_ACTION.edit}
          </Button>
        ),
        can('mall:promotion:delete') && (
          <Popconfirm key="delete" title="确认删除该轮播图？" onConfirm={() => destroy(row.id)}>
            <Button type="link" danger disabled={remove.isPending}>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];
  if (!can('mall:promotion:list')) return <Result status="403" title="没有轮播图列表权限" />;
  const loaded = editor?.id ? detail.data : undefined;
  const initial: BannerSave = loaded
    ? {
        title: loaded.title,
        url: loaded.url,
        picUrl: loaded.picUrl,
        sort: loaded.sort,
        status: loaded.status,
        position: loaded.position,
        memo: loaded.memo,
      }
    : { title: '', url: '', picUrl: '', sort: 0, status: 0, position: 1, memo: null };
  return (
    <AdminListPage title="轮播图管理">
      <AdminProTable<Banner>
        fitContent
        loadError={
          rows.isError
            ? {
                title: '轮播图读取失败',
                description: String(rows.error),
                retry: () => rows.refetch(),
              }
            : undefined
        }
        workspaceColumns={{ defaultHidden: ['sort'] }}
        statusTabs={{
          ...activityStatusTabs(filters.status, (status) => {
            setFilters((current) => ({ ...current, status }));
            setPage((current) => ({ ...current, pageNum: 1 }));
          }),
          items: [
            { key: 'all', label: '全部' },
            { key: '0', label: '开启' },
            { key: '1', label: '关闭' },
          ],
        }}
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="main"
        options={{ reload: false }}
        rowKey="id"

        columns={columns}
        dataSource={rows.data?.records ?? []}
        loading={rows.isFetching}
        onSubmit={(value) => {
          setFilters({
            title: typeof value.title === 'string' ? value.title : undefined,
            status: filters.status,
            position: Object.hasOwn(POSITIONS, String(value.position))
              ? (Number(value.position) as Banner['position'])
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
          can('mall:promotion:create') && (
            <Button
              key="new"
              type="primary"
              onClick={() => setEditor({ id: null, readOnly: false })}
            >
              新增轮播图
            </Button>
          ),
        ]}
      />
      {editor?.id &&
        (!can('mall:promotion:query') ||
          detail.isError ||
          !loaded ||
          (detail.isFetching && !detail.isFetchedAfterMount)) && (
          <Modal
            open
            title={editor.readOnly ? '查看轮播图' : '编辑轮播图'}
            footer={<Button onClick={() => setEditor(undefined)}>关闭</Button>}
            onCancel={() => setEditor(undefined)}
            maskClosable={false}
          >
            {!can('mall:promotion:query') ? (
              <Result status="403" title="没有轮播图查询权限" />
            ) : detail.isError ? (
              <Alert
                type="error"
                title="详情读取失败"
                description={String(detail.error)}
                action={<Button onClick={() => detail.refetch()}>重试</Button>}
              />
            ) : (
              <Spin tip="正在读取轮播图…">
                <div style={{ minHeight: 100 }} />
              </Spin>
            )}
          </Modal>
        )}
      {editor &&
        (!editor.id ||
          (can('mall:promotion:query') &&
            loaded &&
            !detail.isError &&
            (!detail.isFetching || detail.isFetchedAfterMount))) && (
          <AdminModalForm<BannerSave>
            key={editor.id ?? 'new'}
            open
            title={`${editor.readOnly ? '查看' : editor.id ? '编辑' : '新增'}轮播图`}
            width={720}
            initialValues={initial}
            modalProps={{
              destroyOnHidden: true,
              maskClosable: false,
              closable: !save.isPending,
              keyboard: !save.isPending,
            }}
            disabled={save.isPending}
            onOpenChange={(open) => {
              if (!open && !save.isPending) setEditor(undefined);
            }}
            submitter={editor.readOnly ? false : { submitButtonProps: { loading: save.isPending } }}
            onFinish={async (value) => {
              if (
                editor.readOnly ||
                save.isPending ||
                !can(editor.id ? 'mall:promotion:update' : 'mall:promotion:create') ||
                (editor.id && !can('mall:promotion:query'))
              ) {
                message.error('没有轮播图保存权限');
                return false;
              }
              try {
                await save.mutateAsync(value);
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
            {editor.readOnly ? (
              <BannerDetails value={loaded!} />
            ) : (
              <>
                <ProFormText name="title" label="标题" rules={[{ required: true }, { max: 100 }]} />
                <ProForm.Item
                  name="url"
                  label="跳转链接"
                  dependencies={['status']}
                  rules={[
                    { required: true },
                    { max: 500 },
                    ({ getFieldValue }) => ({
                      validator: (_, v) =>
                        getFieldValue('status') === 1 || !v || safeDiyLink(v)
                          ? Promise.resolve()
                          : Promise.reject(Error('请选择小程序页面或填写 HTTPS 链接')),
                    }),
                  ]}
                >
                  <DiyLinkInput maxLength={500} disabled={save.isPending} />
                </ProForm.Item>
                <ProForm.Item
                  name="picUrl"
                  label="图片地址"
                  dependencies={['status']}
                  rules={[
                    { required: true },
                    { max: 500 },
                    ({ getFieldValue }) => ({
                      validator: (_, v) =>
                        getFieldValue('status') === 1 || !v || safeDiyImageUrl(v)
                          ? Promise.resolve()
                          : Promise.reject(Error('请填写有效的 HTTPS 图片地址')),
                    }),
                  ]}
                >
                  <SharedImageUrlInput disabled={save.isPending} />
                </ProForm.Item>
                <ProFormSelect
                  name="position"
                  label="位置"
                  options={Object.entries(POSITIONS).map(([value, item]) => ({
                    value: Number(value),
                    label: item.text,
                  }))}
                  rules={[{ required: true }]}
                />
                <ProFormSelect
                  name="status"
                  label="状态"
                  options={[
                    { value: 0, label: '开启' },
                    { value: 1, label: '关闭' },
                  ]}
                  rules={[{ required: true }]}
                />
                <ProFormDigit
                  name="sort"
                  label="排序"
                  min={0}
                  fieldProps={{ precision: 0 }}
                  rules={[{ required: true }]}
                />
                <ProFormTextArea name="memo" label="备注" fieldProps={{ maxLength: 255 }} />
              </>
            )}
          </AdminModalForm>
        )}
    </AdminListPage>
  );
}

function BannerDetails({ value }: { value: Banner }) {
  return (
    <Descriptions
      column={1}
      items={[
        { key: 'title', label: '标题', children: value.title },
        { key: 'url', label: '跳转链接', children: value.url },
        {
          key: 'pic',
          label: '图片',
          children: safeDiyImageUrl(value.picUrl) ? (
            <Image src={value.picUrl} width={240} />
          ) : (
            value.picUrl
          ),
        },
        { key: 'position', label: '位置', children: POSITIONS[value.position].text },
        { key: 'status', label: '状态', children: value.status === 0 ? '开启' : '关闭' },
        { key: 'sort', label: '排序', children: value.sort },
        { key: 'browse', label: '点击量', children: value.browseCount },
        { key: 'memo', label: '备注', children: value.memo || '—' },
      ]}
    />
  );
}
