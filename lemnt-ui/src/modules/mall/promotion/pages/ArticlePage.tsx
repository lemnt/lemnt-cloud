import { useRef, useState } from 'react';

import { ProFormDigit, ProFormSelect, ProFormText } from '@ant-design/pro-components';
import { Alert, App, Button, Popconfirm, Result, Tabs } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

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
import type { Article, ArticleCategory, ArticleCategoryInput } from '../api/articleApi';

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
  const [title, setTitle] = useState<string>();
  const [page, setPage] = useState({ pageNum: 1, pageSize: 20 });
  const articles = useQuery({
    queryKey: ['mall', 'promotion', 'articles', 'page', title, page],
    queryFn: () => getArticlePage({ ...page, title }),
    enabled: can('mall:promotion:list'),
  });
  const columns: ProColumns<Article>[] = [
    { title: '标题', dataIndex: 'title', width: 240, ellipsis: true },
    { title: '作者', dataIndex: 'author', search: false, width: 128, ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      search: false,
      valueEnum: { 0: { text: '启用', status: 'Success' }, 1: { text: '停用', status: 'Default' } },
    },
    { title: '浏览次数', dataIndex: 'browseCount', search: false },
    {
      title: '操作',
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
            编辑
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
              删除
            </Button>
          </Popconfirm>
        ) : null,
      ],
    },
  ];
  return (
    <>
      {articles.isError && (
        <Alert type="error" title="文章列表读取失败" description={String(articles.error)} />
      )}
      <AdminProTable<Article>
        rowKey="id"
        columns={columns}
        loading={articles.isFetching}
        dataSource={articles.data?.data ?? []}
        options={{ reload: false }}
        onSubmit={(values) => {
          setTitle(typeof values.title === 'string' ? values.title : undefined);
          setPage({ ...page, pageNum: 1 });
        }}
        onReset={() => {
          setTitle(undefined);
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
    { title: '名称', dataIndex: 'name' },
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
            编辑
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
              删除
            </Button>
          </Popconfirm>
        ) : null,
      ],
    },
  ];
  return (
    <>
      <AdminProTable<ArticleCategory>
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
  if (!can('mall:promotion:list')) return <Result status="403" title="没有文章列表权限" />;
  return (
    <AdminListPage title="商城文章">
      <Tabs
        destroyOnHidden
        items={[
          { key: 'articles', label: '文章', children: <Articles /> },
          { key: 'categories', label: '文章分类', children: <Categories /> },
        ]}
      />
    </AdminListPage>
  );
}
