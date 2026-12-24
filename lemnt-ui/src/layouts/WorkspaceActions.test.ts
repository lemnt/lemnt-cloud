import { expect, it } from 'vitest';
import { workspaceCreateEntries } from './WorkspaceActions';
import { normalizeMenus } from '@/router/menu';

it('快捷新建需要当前角色菜单和全部真实权限，隐藏路径不构造入口', () => {
  const menus = normalizeMenus([
    {
      path: 'mall',
      children: [
        { path: 'spu', component: 'mall/spu/index' },
        { path: 'coupon', component: 'mall/coupon/index', hidden: true },
        { path: 'article', component: 'mall/promotion/article/index' },
      ],
    },
  ]);
  expect(workspaceCreateEntries(menus, () => true).map((entry) => entry.title)).toEqual([
    '新增商品',
    '新增文章',
  ]);
  expect(
    workspaceCreateEntries(menus, (p) => p !== 'product:spec:query').map((entry) => entry.title),
  ).toEqual(['新增文章']);
  expect(workspaceCreateEntries([], () => true)).toEqual([]);
});
