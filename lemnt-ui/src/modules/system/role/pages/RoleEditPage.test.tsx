import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import RoleEditPage from './RoleEditPage';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

function render(search = '') {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: '/system/role/edit', element: <RoleEditPage /> }], {
    initialEntries: ['/system/role/edit' + search],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

it('角色新增和修改深链接分别要求列表、新增和查询/修改权限', () => {
  permissions.clear();
  permissions.add('system:role:list');
  expect(render()).toContain('403');
  permissions.add('system:role:add');
  expect(render()).toContain('新增角色');
  expect(render('?id=2')).toContain('403');
  permissions.add('system:role:edit');
  expect(render('?id=2')).toContain('403');
  permissions.add('system:role:query');
  expect(render('?id=2')).toContain('修改角色');
});

it('角色直链拒绝内置管理员，以及无效或不能精确表示的数字编号', () => {
  permissions.clear();
  for (const permission of ['list', 'query', 'add', 'edit']) {
    permissions.add('system:role:' + permission);
  }
  expect(render('?id=1')).toContain('403');
  for (const invalid of ['', '0', '-2', '2e3', '1.5', '01', '9007199254740993']) {
    expect(render('?id=' + invalid)).toContain('角色编号无效');
  }
});
