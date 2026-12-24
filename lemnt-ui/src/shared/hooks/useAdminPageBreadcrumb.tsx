import { useContext, type ReactNode } from 'react';
import { Link, UNSAFE_LocationContext } from 'react-router-dom';
import type { BreadcrumbProps } from 'antd';
import { resolvePageTrail } from '@/router/pageTrail';
import { standalonePages } from '@/router/routes';
import { rememberedListUrl } from '@/shared/listContext/listContextMemory';
import { useSession } from '@/stores/userStore';

/** 只为可访问的列表添加站内链接；目录只展示文字，当前页不再重复链接。 */
export function useAdminPageBreadcrumb(title?: ReactNode): BreadcrumbProps {
  const menus = useSession((state) => state.menus);
  const userId = useSession((state) => state.user?.user?.userId);
  // 独立渲染业务组件（例如静态回归测试）时没有路由上下文，仍可显示当前标题。
  const pathname = useContext(UNSAFE_LocationContext)?.location.pathname ?? '';
  const trail = resolvePageTrail(Array.isArray(menus) ? menus : [], pathname);
  const isStandalone = Object.hasOwn(standalonePages, pathname);
  const items: NonNullable<BreadcrumbProps['items']> = trail.map((route, index) => {
    const label = route.meta?.title || route.name || route.path;
    const isLeaf = index === trail.length - 1;
    return {
      key: route.path,
      title:
        isLeaf && isStandalone ? (
          <Link to={rememberedListUrl(userId, route.path)}>{label}</Link>
        ) : isLeaf && title && !isStandalone ? (
          title
        ) : (
          label
        ),
    };
  });
  if (isStandalone || !items.length) {
    const currentTitle = title || (isStandalone ? '编辑' : undefined);
    if (currentTitle) items.push({ key: pathname || 'current', title: currentTitle });
  }
  return { items };
}

/** 编辑页返回实际授权的列表地址；后端自定义菜单路径时也能正确返回。 */
export function useAdminListPath(fallback: string): string {
  const menus = useSession((state) => state.menus);
  const userId = useSession((state) => state.user?.user?.userId);
  const pathname = useContext(UNSAFE_LocationContext)?.location.pathname ?? '';
  if (!Object.hasOwn(standalonePages, pathname)) return fallback;
  const path = resolvePageTrail(Array.isArray(menus) ? menus : [], pathname).at(-1)?.path;
  return path ? rememberedListUrl(userId, path) : fallback;
}
