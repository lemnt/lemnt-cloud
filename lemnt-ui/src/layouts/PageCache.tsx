import { Activity, Suspense, useLayoutEffect, useMemo, useState } from 'react';
import { App, ConfigProvider, Spin } from 'antd';
import { Route, Routes, useLocation } from 'react-router-dom';
import { pages, standalonePages } from '@/router/routes';
import { findRoute } from '@/router/menu';
import {
  createListContextScope,
  rememberListLocation,
  listContextEpoch,
} from '@/shared/listContext/listContextMemory';
import type { ListContextScope } from '@/shared/listContext/listContextMemory';
import { getCacheableComponent, updateCachedPages } from './pageCacheState';
import { usePageScroll } from './usePageScroll';
import type { ReactNode } from 'react';
import type { MenuRoute } from '@/router/menu';
import type { CachedPage } from './pageCacheState';

interface PageCacheProps {
  menus: MenuRoute[];
  userId?: number;
  children: ReactNode;
}

interface CachedPageViewProps {
  entry: CachedPage;
  isVisible: boolean;
  userId?: number;
}

interface UncachedPageViewProps {
  children: ReactNode;
  component?: string;
  scrollScope?: ListContextScope;
}

function businessClass(component?: string) {
  return /^(home|mall|trade|member)\//.test(component ?? '') ? 'business-page' : undefined;
}

function CachedPageView({ entry, isVisible, userId }: CachedPageViewProps) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const { pathname, search } = entry.location;
  const epoch = listContextEpoch();
  const scrollScope = useMemo(
    () => createListContextScope(userId, pathname, `scroll:${search}`, epoch),
    [userId, pathname, search, epoch],
  );
  usePageScroll(container, isVisible, scrollScope);
  const Page = pages[entry.component];
  return (
    <div ref={setContainer} className={businessClass(entry.component)} hidden={!isVisible}>
      {container ? (
        <Activity mode={isVisible ? 'visible' : 'hidden'}>
          {/* 弹窗和下拉框随页面容器隐藏，避免保活页面的 Portal 留在 body 上。 */}
          <ConfigProvider getPopupContainer={() => container}>
            <App component={false}>
              <Suspense fallback={<Spin />}>
                {/* 使用公开的 location 覆盖，避免隐藏页读取到其他页面的 URL。 */}
                <Routes location={entry.location}>
                  <Route path="*" element={<Page />} />
                </Routes>
              </Suspense>
            </App>
          </ConfigProvider>
        </Activity>
      ) : (
        <Spin />
      )}
    </div>
  );
}

function UncachedPageView({ children, scrollScope, component }: UncachedPageViewProps) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  usePageScroll(container, true, scrollScope);
  return (
    <div ref={setContainer} className={businessClass(component)}>
      <Suspense fallback={<Spin />}>{children}</Suspense>
    </div>
  );
}

export function PageCache({ menus, userId, children }: PageCacheProps) {
  const location = useLocation();
  const [cached, setCached] = useState<CachedPage[]>([]);
  const component = getCacheableComponent(menus, location.pathname);
  const current = component && pages[component] ? { component, location } : undefined;
  const entries = updateCachedPages(cached, current);
  const route = findRoute(menus, location.pathname);
  const listAllowed =
    !Object.hasOwn(standalonePages, location.pathname) &&
    Boolean(
      (route?.component && pages[route.component] && !route.meta?.link) ||
      location.pathname === '/index' ||
      location.pathname === '/user/profile',
    );
  const epoch = listContextEpoch();
  useLayoutEffect(() => {
    if (listAllowed)
      rememberListLocation(userId, location.pathname, location.search, location.hash);
  }, [userId, location.pathname, location.search, location.hash, listAllowed, epoch]);
  const uncachedScrollScope = useMemo(
    () =>
      listAllowed
        ? createListContextScope(userId, location.pathname, `scroll:${location.search}`, epoch)
        : undefined,
    [listAllowed, userId, location.pathname, location.search, epoch],
  );
  useLayoutEffect(() => {
    // 统一由页面实例恢复位置，避免浏览器历史恢复覆盖另一页的缓存位置。
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);
  // 导航提交前同步登记，避免先渲染临时页面再换到缓存容器导致重复挂载。
  if (entries !== cached) setCached(entries);

  return (
    <>
      {entries.map((entry) => (
        <CachedPageView
          key={entry.location.pathname}
          entry={entry}
          userId={userId}
          isVisible={current?.location.pathname === entry.location.pathname}
        />
      ))}
      {!current && (
        <UncachedPageView
          component={
            standalonePages[location.pathname] ??
            route?.component ??
            (location.pathname === '/index' ? 'home/index' : undefined)
          }
          key={location.pathname}
          scrollScope={uncachedScrollScope}
        >
          {children}
        </UncachedPageView>
      )}
    </>
  );
}
