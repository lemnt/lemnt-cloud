import { renderToStaticMarkup } from 'react-dom/server';
import { Breadcrumb } from 'antd';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { normalizeMenus } from '@/router/menu';
import { useAdminListPath, useAdminPageBreadcrumb } from './useAdminPageBreadcrumb';

const { state } = vi.hoisted(() => ({
  state: { menus: [] as unknown },
}));
vi.mock('@/stores/userStore', () => ({
  useSession: (selector: (value: typeof state) => unknown) => selector(state),
}));

function Trail({ title }: { title?: string }) {
  const breadcrumb = useAdminPageBreadcrumb(title);
  return <Breadcrumb {...breadcrumb} />;
}

it('独立页展示真实授权列表链接、上级文字和当前标题，保留 SPA 路由', () => {
  state.menus = normalizeMenus([
    {
      path: 'custom-system',
      meta: { title: '系统管理' },
      children: [{ path: 'accounts', component: 'system/user/index', meta: { title: '用户列表' } }],
    },
  ]);
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/system/user/edit?id=2']}>
      <Trail title="修改用户" />
    </MemoryRouter>,
  );
  expect(html).toContain('系统管理');
  expect(html).toContain('href="/custom-system/accounts"');
  expect(html).toContain('用户列表');
  expect(html).toContain('修改用户');
  expect(html).not.toContain('href="/custom-system"');
});

it('列表页的当前标题不链接自身', () => {
  state.menus = normalizeMenus([
    { path: 'system', children: [{ path: 'user', component: 'system/user/index' }] },
  ]);
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/system/user']}>
      <Trail title="用户管理" />
    </MemoryRouter>,
  );
  expect(html).toContain('用户管理');
  expect(html).not.toContain('href="/system/user"');
});

it('无菜单授权或缺少路由上下文时不制造列表链接', () => {
  state.menus = undefined;
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/system/user/edit?id=2']}>
      <Trail title="修改用户" />
    </MemoryRouter>,
  );
  expect(html).toContain('修改用户');
  expect(html).not.toContain('href=');

  state.menus = () => [];
  expect(renderToStaticMarkup(<Trail title="用户管理" />)).toContain('用户管理');
});

it('返回列表使用当前授权菜单地址并在无法解析时使用既有路径', () => {
  function BackPath() {
    return <span>{useAdminListPath('/system/user')}</span>;
  }
  state.menus = normalizeMenus([{ path: 'accounts', component: 'system/user/index' }]);
  expect(
    renderToStaticMarkup(
      <MemoryRouter initialEntries={['/system/user/edit']}>
        <BackPath />
      </MemoryRouter>,
    ),
  ).toContain('/accounts');
  state.menus = [];
  expect(
    renderToStaticMarkup(
      <MemoryRouter initialEntries={['/system/user/edit']}>
        <BackPath />
      </MemoryRouter>,
    ),
  ).toContain('/system/user');
});
