import type { MenuRoute } from '@/router/menu';

interface DomainDefinition {
  key: string;
  title: string;
  icon: string;
  matches: (component: string) => boolean;
}

/** 只调整已授权菜单的展示归类，不改变原路由、组件注册键或权限树。 */
const BUSINESS_DOMAINS: DomainDefinition[] = [
  {
    key: 'product',
    title: '商品',
    icon: 'shopping',
    matches: (component) => /^mall\/(spu|category|brand|spec|spec-value|comment)\//.test(component),
  },
  {
    key: 'order',
    title: '订单',
    icon: 'list',
    matches: (component) =>
      /^trade\/(order|refund|delivery|pick-up-store|pick-up-verify|config)\//.test(component),
  },
  {
    key: 'marketing',
    title: '营销',
    icon: 'gift',
    matches: (component) =>
      component.startsWith('mall/coupon/') ||
      /^mall\/promotion\/(reward-activity|discount-activity|seckill-config|seckill-activity|combination-activity|combination-record|bargain-activity|bargain-record|point-activity)\//.test(
        component,
      ),
  },
  {
    key: 'brokerage',
    title: '分销',
    icon: 'peoples',
    matches: (component) => component.startsWith('trade/brokerage/'),
  },
  {
    key: 'finance',
    title: '财务',
    icon: 'money',
    matches: (component) =>
      /^trade\/(payment[^/]*|pay-[^/]+|wallet[^/]*|recharge-package)\//.test(component),
  },
  {
    key: 'statistics',
    title: '统计',
    icon: 'chart',
    matches: (component) => component.startsWith('trade/statistics/'),
  },
  {
    key: 'content',
    title: '内容',
    icon: 'documentation',
    matches: (component) =>
      /^mall\/promotion\/(article|article-category|kefu|banner)\//.test(component),
  },
  {
    key: 'decoration',
    title: '装修',
    icon: 'component',
    matches: (component) => /^mall\/promotion\/(diy)\//.test(component),
  },
];

export interface NavigationDomain {
  key: string;
  title: string;
  icon?: string;
  routes: MenuRoute[];
  /** 目录型入口展示二级栏，首页和原本独立的菜单直接跳转。 */
  hasPanel: boolean;
}

export function routeTitle(route: MenuRoute): string {
  return route.meta?.title || route.name || route.path;
}

function filterTree(routes: MenuRoute[], matches: (route: MenuRoute) => boolean): MenuRoute[] {
  return routes.flatMap((route) => {
    if (route.hidden || route.path === '/index') return [];
    if (!route.children?.length) return matches(route) ? [route] : [];
    const children = filterTree(route.children, matches);
    return children.length ? [{ ...route, children }] : [];
  });
}

function businessDomainKey(route: MenuRoute): string | undefined {
  return BUSINESS_DOMAINS.find(({ matches }) => matches(route.component ?? ''))?.key;
}

export function buildNavigationDomains(menus: MenuRoute[]): NavigationDomain[] {
  const home: NavigationDomain = {
    key: 'home',
    title: '工作台',
    icon: 'dashboard',
    routes: [{ path: '/index', meta: { title: '工作台' } }],
    hasPanel: true,
  };
  const domains: NavigationDomain[] = [home];
  for (const root of menus) {
    if (root.hidden || root.path === '/index') continue;
    // 商城/交易下的既有功能按组件键细分；自定义目录仍保持后端的树结构。
    const shouldSplit = root.path === '/mall' || root.path === '/trade' || !root.children?.length;
    const source = root.children?.length ? root.children : [root];
    if (shouldSplit) {
      for (const definition of BUSINESS_DOMAINS) {
        const routes = filterTree(source, (route) => businessDomainKey(route) === definition.key);
        if (!routes.length) continue;
        const existing = domains.find((domain) => domain.key === definition.key);
        if (existing) {
          existing.routes.push(...routes);
        } else {
          domains.push({
            key: definition.key,
            title: definition.title,
            icon: definition.icon,
            routes,
            hasPanel: true,
          });
        }
      }
    }
    const remaining = filterTree(source, (route) => !shouldSplit || !businessDomainKey(route));
    if (remaining.length) {
      domains.push({
        key: `root:${root.path}`,
        title:
          root.path === '/member' ? '会员' : root.path === '/system' ? '系统' : routeTitle(root),
        icon: root.meta?.icon,
        routes: remaining,
        hasPanel: Boolean(root.children?.length),
      });
    }
  }
  // 固定业务域顺序不依赖查询返回的先后；其余自定义目录保持原始次序。
  const order = [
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
  ];
  return [...domains].sort((a, b) => {
    const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
    return rank(a.key) - rank(b.key);
  });
}

export function findNavigationTrail(routes: MenuRoute[], path?: string): MenuRoute[] {
  if (!path) return [];
  for (const route of routes) {
    if (!route.children?.length && route.path === path) return [route];
    const nested = findNavigationTrail(route.children ?? [], path);
    if (nested.length) return [route, ...nested];
  }
  return [];
}

export function findNavigationDomain(domains: NavigationDomain[], path?: string) {
  return domains.find((domain) => findNavigationTrail(domain.routes, path).length > 0);
}

export function firstNavigationPath(routes: MenuRoute[]): string | undefined {
  for (const route of routes) {
    if (!route.children?.length) return route.path;
    const child = firstNavigationPath(route.children);
    if (child) return child;
  }
}

const DOMAIN_LANDING_COMPONENTS: Record<string, string> = {
  product: 'mall/spu/index',
  order: 'trade/order/index',
  marketing: 'mall/promotion/reward-activity/index',
  finance: 'trade/payment/index',
  statistics: 'trade/statistics/index',
  content: 'mall/promotion/article/index',
  decoration: 'mall/promotion/diy/index',
  'root:/member': 'member/user/index',
  'root:/system': 'system/user/index',
};

/** 根据组件定位已授权的内部菜单，保留隐藏子页面入口。 */
export function findComponentPath(routes: MenuRoute[], component: string): string | undefined {
  for (const route of routes) {
    if (!route.meta?.link && !route.children?.length && route.component === component)
      return route.path;
    const child = findComponentPath(route.children ?? [], component);
    if (child) return child;
  }
}

/** 仅恢复当前仍可访问的菜单，否则进入业务主列表或首个可见项。 */
export function domainEntryPath(domain: NavigationDomain, lastPath?: string): string | undefined {
  if (lastPath && findNavigationTrail(domain.routes, lastPath).length) return lastPath;
  const component = DOMAIN_LANDING_COMPONENTS[domain.key];
  return (
    (component ? findComponentPath(domain.routes, component) : undefined) ??
    firstNavigationPath(domain.routes)
  );
}
