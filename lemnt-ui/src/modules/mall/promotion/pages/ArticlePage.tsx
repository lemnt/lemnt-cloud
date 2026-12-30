import { useSession } from '@/stores/userStore';
import { homeShortcuts } from '@/modules/home/homeNavigation';
import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useRef, useState } from 'react';

import { ProFormDigit, ProFormSelect, ProFormText } from '@ant-design/pro-components';
import { App, Button, Popconfirm, Result, Tabs } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import {
  deleteArticle,
  deleteArticleCategory,
  getArticleCategories,
  getArticlePage,
  saveArticleCategory,
} from '../api/articleApi';

import type { ActionType, ProColumns } from '@ant-design/pro-components';
import type { ArticleListItem, ArticleCategory, ArticleCategoryInput } from '../api/articleApi';

const statusOptions = [
  { label: '启用', value: 0 },
  { label: '停用', value: 1 },
];
const required = [{ required: true }];

function Articles() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [filters, setFilters] = useAdminListState<{
    title?: string;
    categoryId?: string;
    recommendHot?: boolean;
    recommendBanner?: boolean;
    status?: 0 | 1;
  }>('filters', {});
  const categories = useQuery({
    queryKey: ['mall', 'promotion', 'articles', 'filterCategories'],
    queryFn: () => getArticleCategories({ pageNum: 1, pageSize: 100 }),
    enabled: can('mall:promotion:list'),
  });
  const [page, setPage] = useAdminListState('page', { pageNum: 1, pageSize: 20 });
  const articles = useQuery({
    queryKey: ['mall', 'promotion', 'articles', 'page', filters, page],
    queryFn: () => getArticlePage({ ...page, ...filters }),
    enabled: can('mall:promotion:list'),
  });
  const columns: ProColumns<ArticleListItem>[] = [
    {
      title: '文章标题',
      dataIndex: 'title',
      width: 290,
      ellipsis: true,
      render: (_, row) => (
        <AdminEntityCell
          title={row.title}
          multiline
          onDetail={
            can('mall:promotion:query')
              ? () =>
                  navigate(
                    '/mall/promotion/article/edit?id=' + encodeURIComponent(row.id) + '&view=1',
                  )
              : undefined
          }
          description={`文章编号：${row.id}`}
          image={row.picUrl ?? null}
        />
      ),
    },
    {
      title: '分类',
      width: 132,
      dataIndex: 'categoryId',
      valueType: 'select',
      fieldProps: {
        options: categories.data?.data.map((row) => ({ value: row.id, label: row.name })),
        disabled: !categories.isSuccess,
        showSearch: true,
      },
      render: (_, row) =>
        categories.data?.data.find((category) => category.id === row.categoryId)?.name ??
        'ID: ' + row.categoryId,
    },
    { title: '作者', dataIndex: 'author', search: false, width: 116, ellipsis: true },
    { title: '浏览量', width: 92, dataIndex: 'browseCount', search: false },
    {
      title: '热门推荐',
      width: 96,
      dataIndex: 'recommendHot',
      valueType: 'select',
      valueEnum: { true: { text: '是' }, false: { text: '否' } },
      renderText: (_, row) => (row.recommendHot ? '是' : '否'),
    },
    {
      title: '轮播推荐',
      width: 96,
      dataIndex: 'recommendBanner',
      valueType: 'select',
      valueEnum: { true: { text: '是' }, false: { text: '否' } },
      renderText: (_, row) => (row.recommendBanner ? '是' : '否'),
    },
    {
      title: '状态',
      width: 90,
      dataIndex: 'status',
      valueEnum: { 0: { text: '启用', status: 'Success' }, 1: { text: '停用', status: 'Default' } },
    },
    {
      title: '操作',
      width: 138,
      valueType: 'option',
      render: (_, row) => [
        can('mall:promotion:update') && can('mall:promotion:query') ? (
          <Button
            type="link"
            key="edit"
            onClick={() =>
              navigate(`/mall/promotion/article/edit?id=${encodeURIComponent(row.id)}`)
            }
          >
            {LIST_ACTION.edit}
          </Button>
        ) : null,
        can('mall:promotion:delete') ? (
          <Popconfirm
            key="delete"
            title="删除这篇文章？"
            onConfirm={async () => {
              const result = await deleteArticle(row.id);
              if (!result.data) message.warning('文章已不存在');
              await cache.invalidateQueries({ queryKey: ['mall', 'promotion', 'articles'] });
            }}
          >
            <Button type="link" danger>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ) : null,
      ],
    },
  ];
  return (
    <>
      <AdminProTable<ArticleListItem>
        fitContent
        loadError={
          articles.isError
            ? {
                title: '文章列表读取失败',
                description: String(articles.error),
                retry: () => articles.refetch(),
              }
            : undefined
        }
        workspaceColumns={{}}
        knownTotal={articles.isSuccess && !articles.isFetching ? articles.data?.total : undefined}
        rememberContext="main"
        rowKey="id"
        columns={columns}
        loading={articles.isFetching}
        dataSource={articles.data?.data ?? []}
        options={{ reload: false }}
        onSubmit={(values) => {
          const bool = (v: unknown) =>
            v === 'true' || v === true ? true : v === 'false' || v === false ? false : undefined;
          const status = (v: unknown) =>
            v === '0' || v === 0 ? 0 : v === '1' || v === 1 ? 1 : undefined;
          setFilters({
            title: typeof values.title === 'string' ? values.title.trim() : undefined,
            categoryId: typeof values.categoryId === 'string' ? values.categoryId : undefined,
            status: status(values.status),
            recommendHot: bool(values.recommendHot),
            recommendBanner: bool(values.recommendBanner),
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
          total: articles.data?.total ?? 0,
          onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
        }}
        toolBarRender={() => [
          can('mall:promotion:create') && can('mall:promotion:query') ? (
            <Button
              key="new"
              type="primary"
              onClick={() => navigate('/mall/promotion/article/edit')}
            >
              新增文章
            </Button>
          ) : null,
          <Button key="refresh" onClick={() => articles.refetch()} loading={articles.isFetching}>
            刷新
          </Button>,
        ]}
      />
    </>
  );
}

function Categories() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const table = useRef<ActionType>(null);
  const [editor, setEditor] = useState<ArticleCategory | 'new' | null>(null);
  const columns: ProColumns<ArticleCategory>[] = [
    {
      title: '分类名称',
      dataIndex: 'name',
      render: (_, row) => (
        <AdminEntityCell
          title={row.name}
          description={'编号：' + row.id}
          image={row.picUrl ?? null}
          compact
        />
      ),
    },
    { title: '排序', dataIndex: 'sort', search: false },
    {
      title: '状态',
      dataIndex: 'status',
      search: false,
      valueEnum: { 0: { text: '启用', status: 'Success' }, 1: { text: '停用', status: 'Default' } },
    },
    {
      title: '操作',
      valueType: 'option',
      render: (_, row) => [
        can('mall:promotion:update') ? (
          <Button type="link" key="edit" onClick={() => setEditor(row)}>
            {LIST_ACTION.edit}
          </Button>
        ) : null,
        can('mall:promotion:delete') ? (
          <Popconfirm
            key="delete"
            title="删除这个分类？"
            onConfirm={async () => {
              const result = await deleteArticleCategory(row.id);
              if (!result.data) message.warning('分类已不存在');
              await table.current?.reload();
              await cache.invalidateQueries({
                queryKey: ['mall', 'promotion', 'articles', 'enabledCategories'],
              });
            }}
          >
            <Button type="link" danger>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ) : null,
      ],
    },
  ];
  return (
    <>
      <AdminProTable<ArticleCategory>
        fitContent
        rememberContext="list-2"
        rowKey="id"
        columns={columns}
        actionRef={table}
        request={({ current, pageSize, name }) =>
          getArticleCategories({ pageNum: current ?? 1, pageSize: pageSize ?? 20, name })
        }
        toolBarRender={() =>
          can('mall:promotion:create')
            ? [
                <Button key="new" type="primary" onClick={() => setEditor('new')}>
                  新增分类
                </Button>,
              ]
            : []
        }
      />
      {editor && (
        <AdminModalForm<ArticleCategoryInput>
          title={editor === 'new' ? '新增分类' : '编辑分类'}
          open
          onOpenChange={(open) => {
            if (!open) setEditor(null);
          }}
          initialValues={editor === 'new' ? { status: 0, sort: 0 } : editor}
          onFinish={async (data) => {
            await saveArticleCategory(data, editor === 'new' ? undefined : editor.id);
            await table.current?.reload();
            await cache.invalidateQueries({
              queryKey: ['mall', 'promotion', 'articles', 'enabledCategories'],
            });
            return true;
          }}
        >
          <ProFormText name="name" label="名称" rules={[{ required: true, max: 100 }]} />
          <ProFormText name="picUrl" label="图片地址" rules={[{ max: 500 }]} />
          <ProFormDigit
            name="sort"
            label="排序"
            min={0}
            fieldProps={{ precision: 0 }}
            rules={required}
          />
          <ProFormSelect name="status" label="状态" options={statusOptions} rules={required} />
        </AdminModalForm>
      )}
    </>
  );
}

export function ArticlePage() {
  const { can } = usePermission();
  const menus = useSession((state) => state.menus);
  const hasCategoryPage =
    homeShortcuts(menus, ['mall/promotion/article-category/index']).length > 0;
  if (!can('mall:promotion:list')) return <Result status="403" title="没有文章列表权限" />;
  return (
    <AdminListPage title="商城文章">
      {hasCategoryPage ? (
        <Articles />
      ) : (
        <Tabs
          className="admin-section-tabs"
          destroyOnHidden
          items={[
            { key: 'articles', label: '文章', children: <Articles /> },
            { key: 'categories', label: '文章分类', children: <Categories /> },
          ]}
        />
      )}
    </AdminListPage>
  );
}

/** 独立分类入口与文章页面中的分类页签共用同一实际业务。 */
export function ArticleCategoryPage() {
  const { can } = usePermission();
  if (!can('mall:promotion:list')) return <Result status="403" title="没有文章分类列表权限" />;
  return (
    <AdminListPage title="文章分类">
      <Categories />
    </AdminListPage>
  );
}
