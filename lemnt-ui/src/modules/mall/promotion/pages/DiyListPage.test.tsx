import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { DiyPageView } from './DiyPage';
const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
const id = '9007199254740993';
const template = {
  id,
  name: '城市生活商城',
  property: '{}',
  used: true,
  usedTime: '2026-12-24 10:00:00',
  remark: null,
  previewPicUrls: [],
};
const page = {
  id: '9007199254740994',
  templateId: id,
  name: '首页',
  property: '{"components":[]}',
  remark: null,
  previewPicUrls: [],
};
function render(search = '') {
  const cache = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  cache.setQueryData(['diy', 'templates-active'], { records: [template], total: 1 });
  cache.setQueryData(['diy', 'templates', { name: '', pageNum: 1, pageSize: 20 }], {
    records: [template],
    total: 1,
  });
  cache.setQueryData(['diy', 'template', id], template);
  cache.setQueryData(['diy', 'pages', { name: '', pageNum: 1, pageSize: 20, templateId: id }], {
    records: [page],
    total: 1,
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <MemoryRouter initialEntries={['/mall/promotion/diy' + search]}>
          <DiyPageView />
        </MemoryRouter>
      </App>
    </QueryClientProvider>,
  );
}
it('模板列表和页面列表不堆叠，深链只定位所属模板、保留长编号和核心页权限', () => {
  permissions.clear();
  expect(render()).toContain('没有装修管理权限');
  permissions.add('mall:promotion:list');
  permissions.add('mall:promotion:query');
  permissions.add('mall:promotion:update');
  const list = render();
  expect(list).toContain('全部模板');
  expect(list).toContain('城市生活商城');
  expect(list).not.toContain('返回模板列表');
  const detail = render('?templateId=' + id);
  expect(detail).toContain('返回模板列表');
  expect(detail).toContain('卡片');
  expect(detail).toContain(page.id);
  expect(detail).toContain('查看详情：首页');
  expect(detail).not.toContain('>预览草稿<');
  expect(detail).toContain('核心页');
  expect(detail).not.toContain('全部模板');
  expect(render('?templateId=9223372036854775808')).toContain('模板编号不合法');
});
