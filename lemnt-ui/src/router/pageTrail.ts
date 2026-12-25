import { standalonePages } from './routes';
import type { MenuRoute } from './menu';

/** 独立页对应原列表的 component 注册键，而非依赖服务端可配置的菜单 URL。 */
export const standalonePageParents: Record<string, string> = {
  '/mall/promotion/diy/edit': 'mall/promotion/diy/index',
  '/mall/spu/edit': 'mall/spu/index',
  '/system/menu/edit': 'system/menu/index',
  '/trade/pay-channel/edit': 'trade/pay-channel/index',
  '/mall/promotion/point-activity/edit': 'mall/promotion/point-activity/index',
  '/mall/promotion/bargain-activity/edit': 'mall/promotion/bargain-activity/index',
  '/mall/promotion/combination-activity/edit': 'mall/promotion/combination-activity/index',
  '/system/user/edit': 'system/user/index',
  '/system/role/edit': 'system/role/index',
  '/member/user/edit': 'member/user/index',
  '/trade/pick-up-store/edit': 'trade/pick-up-store/index',
  '/mall/promotion/article/edit': 'mall/promotion/article/index',
  '/mall/promotion/reward-activity/edit': 'mall/promotion/reward-activity/index',
  '/mall/promotion/discount-activity/edit': 'mall/promotion/discount-activity/index',
  '/mall/promotion/seckill-activity/edit': 'mall/promotion/seckill-activity/index',
  '/mall/coupon/edit': 'mall/coupon/index',
  '/trade/delivery-templates/edit': 'trade/delivery/express-template/index',
  '/mall/spu/detail': 'mall/spu/index',
  '/trade/order/detail': 'trade/order/index',
  '/trade/refund/detail': 'trade/refund/index',
  '/trade/payment/detail': 'trade/payment/index',
  '/trade/payment-refund/detail': 'trade/payment-refund/index',
  '/trade/wallet-recharge/detail': 'trade/wallet-recharge/index',
  '/trade/wallet/detail': 'trade/wallet/index',
  '/member/user/detail': 'member/user/index',
};

function findTrail(menus: MenuRoute[], matches: (route: MenuRoute) => boolean): MenuRoute[] {
  for (const route of menus) {
    if (!route.children?.length && matches(route)) return [route];
    const child = findTrail(route.children ?? [], matches);
    if (child.length) return [route, ...child];
  }
  return [];
}

/**
 * 从已经授权的菜单树中解析面包屑路径。
 * 直接打开独立编辑页时返回对应列表的完整菜单路径；查无授权菜单则不制造父级入口。
 */
export function resolvePageTrail(menus: MenuRoute[], pathname: string): MenuRoute[] {
  if (Object.hasOwn(standalonePages, pathname)) {
    const component = standalonePageParents[pathname];
    if (!component) return [];
    return findTrail(menus, (route) => route.component === component && !route.meta?.link);
  }

  const trail = findTrail(menus, (route) => route.path === pathname);
  if (trail.length) return trail;
  if (pathname === '/index') return [{ path: pathname, meta: { title: '工作台' } }];
  if (pathname === '/user/profile') return [{ path: pathname, meta: { title: '个人中心' } }];
  return [];
}
