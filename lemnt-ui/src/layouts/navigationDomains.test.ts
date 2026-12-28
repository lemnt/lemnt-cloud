import { describe, expect, it } from 'vitest';
import { normalizeMenus } from '@/router/menu';
import { resolvePageTrail } from '@/router/pageTrail';
import {
  buildNavigationDomains,
  domainEntryPath,
  findNavigationDomain,
  findNavigationTrail,
  firstNavigationPath,
} from './navigationDomains';

const menus = normalizeMenus([
  {
    path: 'system',
    meta: { title: '系统管理' },
    children: [{ path: 'user', component: 'system/user/index' }],
  },
  {
    path: 'mall',
    children: [
      { path: 'product-custom', component: 'mall/spu/index' },
      { path: 'hidden', component: 'mall/brand/index', hidden: true },
      {
        path: 'promotion',
        meta: { title: '促销管理' },
        children: [
          { path: 'reward', component: 'mall/promotion/reward-activity/index' },
          { path: 'article', component: 'mall/promotion/article/index' },
          { path: 'diy', component: 'mall/promotion/diy/index' },
        ],
      },
      { path: 'future', component: 'mall/future/index' },
    ],
  },
  {
    path: 'trade',
    children: [
      { path: 'order', component: 'trade/order/index' },
      { path: 'wallet', component: 'trade/wallet/index' },
      { path: 'brokerage', component: 'trade/brokerage/index' },
      { path: 'statistics', component: 'trade/statistics/index' },
    ],
  },
  { path: 'member', children: [{ path: 'user', component: 'member/user/index' }] },
  {
    path: 'custom',
    meta: { title: '自定义目录' },
    children: [
      {
        path: 'nested',
        children: [{ path: 'leaf', component: 'mall/category/index' }],
      },
      { path: 'hidden', hidden: true, children: [{ path: 'leaf', component: 'other' }] },
    ],
  },
  { path: 'empty', children: [{ path: 'hidden', hidden: true, component: 'other' }] },
]);

describe('双色双栏导航', () => {
  it('按既有组件归属分组，保留后端 URL 和自定义目录', () => {
    const result = buildNavigationDomains(menus);
    expect(result.map((domain) => domain.key)).toEqual([
      'home',
      'product',
      'order',
      'root:/member',
      'marketing',
      'brokerage',
      'finance',
      'statistics',
      'decoration',
      'content',
      'root:/system',
      'root:/mall',
      'root:/custom',
    ]);
    expect(firstNavigationPath(result.find((domain) => domain.key === 'product')!.routes)).toBe(
      '/mall/product-custom',
    );
    expect(findNavigationDomain(result, '/mall/promotion/article')?.key).toBe('content');
    expect(findNavigationDomain(result, '/mall/promotion/diy')?.key).toBe('decoration');
    expect(findNavigationDomain(result, '/trade/wallet')?.key).toBe('finance');
    expect(findNavigationDomain(result, '/trade/brokerage')?.key).toBe('brokerage');
    expect(findNavigationDomain(result, '/mall/future')?.key).toBe('root:/mall');
    const custom = result.find((domain) => domain.key === 'root:/custom')!;
    expect(
      findNavigationTrail(custom.routes, '/custom/nested/leaf').map((route) => route.path),
    ).toEqual(['/custom/nested', '/custom/nested/leaf']);
  });

  it('隐藏菜单、隐藏祖先、空目录和无权限的独立页面不会成为入口', () => {
    const result = buildNavigationDomains(menus);
    expect(findNavigationDomain(result, '/mall/hidden')).toBeUndefined();
    expect(findNavigationDomain(result, '/custom/hidden/leaf')).toBeUndefined();
    expect(result.some((domain) => domain.key === 'root:/empty')).toBe(false);
    expect(buildNavigationDomains([]).map((domain) => domain.key)).toEqual(['home']);
    const path = resolvePageTrail(menus, '/system/role/edit').at(-1)?.path;
    expect(findNavigationDomain(result, path)).toBeUndefined();
  });

  it('独立编辑页按真实授权列表的 component 高亮，不使用路径前缀猜测', () => {
    const result = buildNavigationDomains(menus);
    const product = resolvePageTrail(menus, '/mall/spu/edit').at(-1)?.path;
    const reward = resolvePageTrail(menus, '/mall/promotion/reward-activity/edit').at(-1)?.path;
    expect(findNavigationDomain(result, product)?.key).toBe('product');
    const marketing = findNavigationDomain(result, reward)!;
    expect(marketing.key).toBe('marketing');
    expect(findNavigationTrail(marketing.routes, reward).map((route) => route.path)).toEqual([
      '/mall/promotion',
      '/mall/promotion/reward',
    ]);
    expect(findNavigationDomain(result, '/mall/product-custom-extra')).toBeUndefined();
  });

  it('优先选择已授权业务主列表，主列表不可见时使用首个可见项', () => {
    const testMenus = normalizeMenus([
      {
        path: 'mall',
        children: [
          { path: 'category', component: 'mall/category/index' },
          { path: 'inventory-alias', component: 'mall/spu/index' },
        ],
      },
    ]);
    const product = buildNavigationDomains(testMenus).find((domain) => domain.key === 'product')!;
    expect(domainEntryPath(product)).toBe('/mall/inventory-alias');
    expect(domainEntryPath(product, '/mall/category')).toBe('/mall/category');
    expect(domainEntryPath(product, '/other')).toBe('/mall/inventory-alias');
    testMenus[0].children![1].hidden = true;
    const limited = buildNavigationDomains(testMenus).find((domain) => domain.key === 'product')!;
    expect(domainEntryPath(limited, '/mall/inventory-alias')).toBe('/mall/category');
  });

  it('兼容平铺菜单和重复工作台，不制造新页面', () => {
    const result = buildNavigationDomains(
      normalizeMenus([
        { path: '/index', component: 'home/index' },
        { path: '/shop/spu', component: 'mall/spu/index' },
        { path: '/shop/category', component: 'mall/category/index' },
        { path: '/special', component: 'custom/index' },
      ]),
    );
    expect(result.map((domain) => domain.key)).toEqual(['home', 'product', 'root:/special']);
    expect(result[1].routes.map((route) => route.path)).toEqual(['/shop/spu', '/shop/category']);
    expect(result[2].hasPanel).toBe(false);
  });
});
