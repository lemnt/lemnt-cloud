import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ProLayout } from '@ant-design/pro-components';
import { FullscreenOutlined, LockOutlined, LogoutOutlined, UserOutlined } from '@ant-design/icons';
import {
  App,
  Breadcrumb,
  Button,
  Dropdown,
  Grid,
  Result,
  Spin,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSession } from '@/stores/userStore';
import { useScreenLock } from '@/stores/screenLockStore';
import { useLayoutSettings } from '@/stores/layoutSettingsStore';
import { ApplicationFooter } from '@/shared/components/ApplicationFooter';
import { BrandLogo } from '@/shared/components/BrandLogo';
import defaultAvatar from '@/shared/assets/default-avatar.png';
import HeaderNotice from '@/modules/system/notice/components/HeaderNotice';
import { getToken } from '../shared/auth/token';
import { findRoute, type MenuRoute } from '../router/menu';
import { pages, standalonePages } from '../router/routes';
import { resolvePageTrail } from '../router/pageTrail';
import { listContextEpoch } from '@/shared/listContext/listContextMemory';
import { PageCache } from './PageCache';
import { MenuIcon } from './MenuIcon';
import { WorkspaceActions } from './WorkspaceActions';
import { DualSidebar, PRIMARY_SIDER_WIDTH, SECONDARY_SIDER_WIDTH } from './DualSidebar';
import { buildNavigationDomains, findNavigationDomain, domainEntryPath } from './navigationDomains';
import styles from './basicLayout.module.css';

const COMPACT_SECONDARY_SIDER_WIDTH = 164;

function navigation(routes: MenuRoute[]): {
  path: string;
  name?: string;
  icon?: ReactNode;
  hideInMenu?: boolean;
  children?: ReturnType<typeof navigation>;
}[] {
  return routes.map((route) => ({
    path: route.path,
    name: route.meta?.title || route.name,
    icon:
      route.meta?.icon && route.meta.icon !== '#' ? <MenuIcon name={route.meta.icon} /> : undefined,
    hideInMenu: route.hidden,
    children: route.children ? navigation(route.children) : undefined,
  }));
}

export default function BasicLayout() {
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const lastPaths = useRef(new Map<string, string>());
  const userId = session.user?.user.userId;
  useEffect(() => {
    lastPaths.current.clear();
  }, [userId]);
  useEffect(() => {
    // 只记录已完成的菜单导航，跳过编辑、详情及被取消的切换。
    const domain = findNavigationDomain(buildNavigationDomains(session.menus), location.pathname);
    if (domain) lastPaths.current.set(domain.key, location.pathname);
  }, [session.menus, location.pathname]);
  const [mobileCollapsed, setMobileCollapsed] = useState(true);
  const [panelPreference, setPanelPreference] = useState<{ compact: boolean; expanded: boolean }>();
  const settings = useLayoutSettings((state) => state.settings);
  const { message } = App.useApp();
  const { token } = theme.useToken();
  useEffect(() => {
    // 以真实路由切换为准；独立页使用父级菜单路径仅用于导航高亮。
    if (screens.md === false) queueMicrotask(() => setMobileCollapsed(true));
  }, [location.key, screens.md]);
  if (!getToken())
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  if (session.loading)
    return (
      <main className={styles.sessionState} aria-busy="true">
        <div className={styles.loadingContent} role="status" aria-live="polite">
          <BrandLogo />
          <Spin size="large" />
          <Typography.Paragraph type="secondary" className={styles.loadingDescription}>
            页面加载中…
          </Typography.Paragraph>
        </div>
      </main>
    );
  if (session.error || !session.user)
    return (
      <main className={styles.sessionState}>
        <Result
          status="error"
          title="加载失败"
          subTitle={session.error}
          extra={<Button onClick={session.initialize}>重试</Button>}
        />
      </main>
    );
  if (location.pathname === '/') return <Navigate to="/index" replace />;
  const route = findRoute(session.menus, location.pathname);
  const standalone = Object.hasOwn(standalonePages, location.pathname)
    ? standalonePages[location.pathname]
    : undefined;
  const menuPath = standalone
    ? resolvePageTrail(session.menus, location.pathname).at(-1)?.path
    : location.pathname;
  const domains = buildNavigationDomains(session.menus);
  const activeDomain = findNavigationDomain(domains, menuPath);
  const isMobile = screens.md === false;
  const isCompact = screens.xl === false;
  const secondarySiderWidth = isCompact ? COMPACT_SECONDARY_SIDER_WIDTH : SECONDARY_SIDER_WIDTH;
  const panelExpanded =
    panelPreference?.compact === isCompact ? panelPreference.expanded : !isCompact;
  const isPanelOpen = Boolean(activeDomain?.hasPanel && panelExpanded);
  const siderWidth = isMobile ? 256 : PRIMARY_SIDER_WIDTH + (isPanelOpen ? secondarySiderWidth : 0);
  const currentTitle =
    route?.meta?.title ||
    route?.name ||
    (standalone
      ? resolvePageTrail(session.menus, location.pathname).at(-1)?.meta?.title
      : undefined);
  const headerItems = Array.from(new Set([activeDomain?.title, currentTitle].filter(Boolean))).map(
    (title) => ({ title }),
  );
  const setPanelExpanded = (expanded: boolean) =>
    setPanelPreference({ compact: isCompact, expanded });
  const Page =
    location.pathname === '/index'
      ? pages['home/index']
      : location.pathname === '/user/profile'
        ? pages['system/user/profile/index']
        : route?.component
          ? pages[route.component]
          : standalone
            ? pages[standalone]
            : undefined;
  return (
    <ProLayout
      {...settings}
      className={`app-shell ${styles.shell} ${!isMobile ? styles.desktopShell : ''}`}
      style={
        {
          '--admin-sider-width': `${siderWidth}px`,
          '--admin-primary-width': `${PRIMARY_SIDER_WIDTH}px`,
        } as CSSProperties
      }
      title="lemnt-cloud"
      logo={isMobile ? <BrandLogo /> : false}
      locale="zh-CN"
      layout="mix"
      splitMenus={false}
      fixSiderbar
      breakpoint={false}
      collapsed={isMobile ? mobileCollapsed : false}
      onCollapse={setMobileCollapsed}
      siderWidth={siderWidth}
      collapsedButtonRender={isMobile ? undefined : false}
      menuContentRender={(props, defaultDom) =>
        props.isMobile ? (
          defaultDom
        ) : (
          <DualSidebar
            domains={domains}
            activeDomain={activeDomain}
            selectedPath={menuPath}
            isPanelOpen={isPanelOpen}
            onTogglePanel={() => setPanelExpanded(!isPanelOpen)}
            onSelectDomain={(domain) => {
              if (domain.key === activeDomain?.key) {
                setPanelExpanded(!isPanelOpen);
                return;
              }
              setPanelExpanded(true);
              const path = domainEntryPath(domain, lastPaths.current.get(domain.key));
              if (path) navigate(path);
            }}
          />
        )
      }
      menu={{ locale: false }}
      menuProps={{
        classNames: { popup: { root: styles.menuPopup } },
        selectedKeys: menuPath ? [menuPath] : [],
      }}
      token={{
        sider: {
          paddingInlineLayoutMenu: 0,
          paddingBlockLayoutMenu: 0,
          colorMenuBackground: token.colorBgContainer,
          colorBgMenuItemCollapsedElevated: token.colorBgElevated,
          colorBgMenuItemHover: token.colorPrimaryBg,
          colorBgMenuItemActive: token.colorPrimaryBgHover,
          colorBgMenuItemSelected: token.colorPrimaryBg,
          colorTextMenu: token.colorTextSecondary,
          colorTextMenuSecondary: token.colorTextTertiary,
          colorTextMenuTitle: token.colorText,
          colorTextMenuSelected: token.colorPrimary,
          colorTextSubMenuSelected: token.colorPrimary,
          colorTextMenuItemHover: token.colorPrimaryHover,
          colorTextMenuActive: token.colorPrimaryActive,
          colorMenuItemDivider: token.colorBorderSecondary,
          colorBgCollapsedButton: token.colorBgContainer,
          colorTextCollapsedButton: token.colorPrimary,
          colorTextCollapsedButtonHover: token.colorPrimaryHover,
        },
        header: {
          heightLayoutHeader: 56,
          colorTextMenuSelected: token.colorPrimary,
          colorBgMenuItemSelected: token.colorPrimaryBg,
        },
        pageContainer: {
          paddingInlinePageContainerContent: screens.sm === false ? 12 : 20,
          paddingBlockPageContainerContent: screens.sm === false ? 12 : 20,
        },
      }}
      headerContentRender={() =>
        !isMobile && <Breadcrumb className={styles.headerBreadcrumb} items={headerItems} />
      }
      onMenuHeaderClick={() => navigate('/index')}
      headerRender={settings.headerRender}
      menuRender={settings.menuRender}
      footerRender={settings.footerRender === false ? false : () => <ApplicationFooter />}
      location={{ ...location, pathname: menuPath ?? '/' }}
      actionsRender={() => [
        <WorkspaceActions key="workspace" />,
        <HeaderNotice key="notice" />,
        <Tooltip key="fullscreen" title="全屏">
          <Button
            type="text"
            aria-label="切换全屏"
            icon={<FullscreenOutlined />}
            onClick={async () => {
              try {
                if (document.fullscreenElement) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
              } catch {
                message.error('当前浏览器无法切换全屏');
              }
            }}
          />
        </Tooltip>,
      ]}
      route={{
        path: '/',
        routes: [
          { path: '/index', name: '工作台', icon: <MenuIcon name="dashboard" /> },
          ...navigation(session.menus),
        ],
      }}
      menuItemRender={(item, dom) => (item.path ? <Link to={item.path}>{dom}</Link> : dom)}
      avatarProps={{
        src: session.user.user.avatar || defaultAvatar,
        icon: <UserOutlined />,
        title: session.user.user.nickName || session.user.user.userName,
        render: (_, dom) => (
          <Dropdown
            menu={{
              items: [
                { key: 'profile', label: '个人中心', icon: <UserOutlined /> },
                { key: 'lock', label: '锁定屏幕', icon: <LockOutlined /> },
                { type: 'divider' },
                { key: 'logout', label: '退出登录', icon: <LogoutOutlined /> },
              ],
              onClick: async ({ key }) => {
                if (key === 'profile') {
                  navigate('/user/profile');
                  return;
                }
                if (key === 'lock') {
                  const user = session.user?.user;
                  if (!user) return;
                  try {
                    useScreenLock
                      .getState()
                      .lock(user.userId, location.pathname + location.search + location.hash);
                  } catch {
                    message.error('锁屏状态保存失败，请检查浏览器存储设置');
                  }
                  return;
                }
                try {
                  await session.logout();
                  navigate('/login');
                } catch (reason) {
                  message.error(String(reason));
                }
              },
            }}
          >
            {dom}
          </Dropdown>
        ),
      }}
    >
      <PageCache
        key={JSON.stringify([
          session.user.user.userId,
          session.user.permissions,
          session.menus,
          listContextEpoch(),
        ])}
        userId={session.user.user.userId}
        menus={session.menus}
      >
        {Page ? (
          <Page key={location.pathname} />
        ) : route ? (
          <Result status="info" title="此页面尚在迁移中" subTitle={route.meta?.title} />
        ) : (
          <Result status="404" title="页面不存在或没有访问权限" />
        )}
      </PageCache>
    </ProLayout>
  );
}
