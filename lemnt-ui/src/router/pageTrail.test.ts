import { describe, expect, it } from 'vitest';
import { normalizeMenus } from './menu';
import { resolvePageTrail, standalonePageParents } from './pageTrail';
import { pages, standalonePages } from './routes';

describe('后台独立编辑页菜单归属与面包屑', () => {
  it('全部独立编辑入口关联已注册的列表页面', () => {
    expect(Object.keys(standalonePageParents).sort()).toEqual(Object.keys(standalonePages).sort());
    for (const component of Object.values(standalonePageParents)) {
      expect(pages[component], component).toBeDefined();
    }
  });

  it('根据授权菜单的 component 找到真实列表 URL 和完整祖先路径，不根据编辑 URL 猜测', () => {
    const menus = normalizeMenus([
      {
        path: 'commerce',
        meta: { title: '商城' },
        children: [
          {
            path: 'fulfillment',
            meta: { title: '交易' },
            children: [
              {
                path: '/trade/custom-delivery-templates',
                meta: { title: '运费模板' },
                component: 'trade/delivery/express-template/index',
              },
            ],
          },
        ],
      },
    ]);
    const trail = resolvePageTrail(menus, '/trade/delivery-templates/edit');
    expect(trail.map((item) => item.path)).toEqual([
      '/commerce',
      '/commerce/fulfillment',
      '/trade/custom-delivery-templates',
    ]);
    expect(trail.map((item) => item.meta?.title)).toEqual(['商城', '交易', '运费模板']);
    expect(resolvePageTrail(menus, '/trade/custom-delivery-templates')).toEqual(trail);
  });

  it('无权访问的列表不产生伪造面包屑或导航入口，移除路径前缀误匹配', () => {
    const menus = normalizeMenus([
      { path: 'system', children: [{ path: 'user', component: 'system/user/index' }] },
      { path: '/system/role', component: 'system/post/index' },
    ]);
    expect(resolvePageTrail(menus, '/system/role/edit')).toEqual([]);
    expect(resolvePageTrail(menus, '/system/user/edit').map((item) => item.path)).toEqual([
      '/system',
      '/system/user',
    ]);
    expect(resolvePageTrail(menus, '/system/user/edit-extra')).toEqual([]);
  });
});
