import { renderToStaticMarkup } from 'react-dom/server';
import { App } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { menuKeys } from '../hooks/menuKeys';
import MenuEditPage from './MenuEditPage';
import type { Menu } from '../types';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/shared/hooks/usePermission', () => ({
  usePermission: () => ({ can: (key: string) => permissions.has(key) }),
}));
vi.mock('@/stores/userStore', () => ({ useSession: () => async () => {} }));

const directory: Menu = {
  menuId: 2,
  parentId: 0,
  orderNum: 0,
  menuName: '测试目录',
  menuType: 'M',
  isFrame: '1',
  isCache: '0',
  visible: '0',
  status: '1',
};
const button: Menu = { ...directory, menuId: 3, parentId: 2, menuType: 'F', menuName: '按钮' };

function render(search = '') {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  cache.setQueryData(menuKeys.list(), [directory, button]);
  cache.setQueryData(menuKeys.detail(directory.menuId), directory);
  const router = createMemoryRouter([{ path: '/edit', element: <MenuEditPage /> }], {
    initialEntries: ['/edit' + search],
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={cache}>
      <App>
        <RouterProvider router={router} />
      </App>
    </QueryClientProvider>,
  );
}

describe('菜单独立编辑页', () => {
  it('校验直接访问权限与安全整数编号', () => {
    permissions.clear();
    expect(render()).toContain('403');
    permissions.add('system:menu:list');
    permissions.add('system:menu:edit');
    expect(render('?id=2')).toContain('403');
    permissions.add('system:menu:query');
    expect(render('?id=9007199254740993')).toContain('无效菜单编号');
    expect(render('?id=2')).toContain('测试目录');
  });
  it('允许新增子菜单，禁止将按钮作为父节点', () => {
    permissions.clear();
    permissions.add('system:menu:list');
    permissions.add('system:menu:add');
    expect(render('?parentId=2')).toContain('新增菜单');
    expect(render('?parentId=3')).toContain('上级菜单不存在或不能添加子菜单');
  });
});
