import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import DiyDesignerPage from './DiyDesignerPage';
import type { DiyPage } from '../types';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

const page: DiyPage = {
  id: '9007199254740993',
  templateId: '9007199254740994',
  name: '首页装修测试',
  remark: null,
  previewPicUrls: [],
  property: JSON.stringify({
    components: [
      { id: 'TitleBar', property: { title: '标题一' } },
      { id: 'TitleBar', property: { title: '标题二' } },
      { id: 'NoticeBar', property: { contents: [{ text: '公告一' }, { text: '公告二' }] } },
      { id: 'UnknownOld', property: { original: '未知原始值' } },
    ],
  }),
};

function render(search: string, value = page) {
  const cache = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  cache.setQueryData(['diy', 'page', value.id], value);
  const router = createMemoryRouter(
    [{ path: '/mall/promotion/diy/edit', element: <DiyDesignerPage /> }],
    {
      initialEntries: ['/mall/promotion/diy/edit' + search],
    },
  );
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

beforeEach(() => permissions.clear());

it('直接路由先校验查询权限及正Long页面编号，然后按更新权限决定编辑或只读', () => {
  expect(render('?id=' + page.id)).toContain('没有装修页面查询权限');
  permissions.add('mall:promotion:query');
  expect(render('?id=')).toContain('页面编号不合法');
  expect(render('?id=9223372036854775808')).toContain('页面编号不合法');
  const readonly = render('?id=' + page.id);
  expect(readonly).toContain('装修草稿预览');
  expect(readonly).toContain('标题一');
  expect(readonly).toContain('标题二');
  expect(readonly).toContain('公告一');
  expect(readonly).toContain('公告二');
  expect(readonly).toContain('未知组件：UnknownOld');
  expect(readonly).not.toContain('保存草稿</span>');
  expect(readonly).not.toContain('组件库');
  expect(readonly).not.toContain('选择页面');
  expect(readonly).toContain('查看 JSON');
  permissions.add('mall:promotion:update');
  expect(render('?id=' + page.id)).toContain('保存草稿');
  expect(render('?id=' + page.id + '&view=1')).toContain('装修草稿预览');
});

it('旧不兼容结构不被替换为空配置，授权编辑人仍可手工导入修复', () => {
  permissions.add('mall:promotion:query');
  permissions.add('mall:promotion:update');
  const html = render('?id=' + page.id, { ...page, property: '{"components":[1]}' });
  expect(html).toContain('旧页面配置无法无损转换');
  expect(html).toContain('原始装修属性');
  expect(html).toContain('导入 JSON');
  expect(html).toContain('components');
});
