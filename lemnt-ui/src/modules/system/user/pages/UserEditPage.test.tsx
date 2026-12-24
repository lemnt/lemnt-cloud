import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import UserEditPage from './UserEditPage';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));

function render(search = '') {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: '/system/user/edit', element: <UserEditPage /> }], {
    initialEntries: ['/system/user/edit' + search],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

it('用户深链接需要列表、查询和相应的新增/修改权限', () => {
  permissions.clear();
  permissions.add('system:user:list');
  permissions.add('system:user:add');
  expect(render()).toContain('403');
  permissions.add('system:user:query');
  expect(render()).toContain('新增用户');
  expect(render('?id=2')).toContain('403');
  permissions.add('system:user:edit');
  expect(render('?id=2')).toContain('修改用户');
});

it('用户直链拒绝内置管理员，以及无效或不能精确表示的数字编号', () => {
  permissions.clear();
  for (const permission of ['list', 'query', 'add', 'edit']) {
    permissions.add('system:user:' + permission);
  }
  expect(render('?id=1')).toContain('403');
  for (const invalid of ['', '0', '-2', '2e3', '1.5', '01', '9007199254740993']) {
    expect(render('?id=' + invalid)).toContain('用户编号无效');
  }
});
