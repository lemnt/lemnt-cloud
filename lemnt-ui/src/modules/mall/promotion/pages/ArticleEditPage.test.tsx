import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import ArticleEditPage from './ArticleEditPage';
import type { Article } from '../api/articleApi';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

const article: Article = {
  id: '9007199254740993',
  title: '测试文章',
  categoryId: '9007199254740994',
  spuId: '9007199254740995',
  content: '<p>测试正文</p>',
  author: '作者',
  recommendHot: true,
  recommendBanner: false,
  sort: 1,
  status: 1,
  browseCount: 0,
};

function render(search = '') {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  client.setQueryData(['mall', 'promotion', 'articles', 'detail', article.id], article);
  client.setQueryData(
    ['mall', 'promotion', 'articles', 'enabledCategories'],
    [{ id: article.categoryId, name: '分类', sort: 1, status: 0 }],
  );
  const router = createMemoryRouter([{ path: '/edit', element: <ArticleEditPage /> }], {
    initialEntries: [`/edit${search}`],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

it('文章新增页需要列表、查询分类与创建权限', () => {
  permissions.clear();
  expect(render()).toContain('403');
  permissions.add('mall:promotion:list');
  permissions.add('mall:promotion:create');
  expect(render()).toContain('403');
  permissions.add('mall:promotion:query');
  expect(render()).toContain('新增文章');
  expect(render('?id=')).toContain('编号不合法');
});

it('文章详情回填并且权限或查看模式禁止编辑', () => {
  permissions.clear();
  permissions.add('mall:promotion:list');
  expect(render(`?id=${article.id}`)).toContain('403');
  permissions.add('mall:promotion:query');
  expect(render(`?id=${article.id}`)).toContain('查看文章');
  permissions.add('mall:promotion:update');
  expect(render(`?id=${article.id}`)).toContain('编辑文章');
  expect(render(`?id=${article.id}&view=1`)).toContain('查看文章');
  expect(render(`?id=${article.id}`)).toContain(article.spuId);
});
