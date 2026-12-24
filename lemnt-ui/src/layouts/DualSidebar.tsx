import { useState } from 'react';
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { Button, Menu, Tooltip } from 'antd';
import { Link } from 'react-router-dom';
import { MenuIcon } from './MenuIcon';
import { findNavigationTrail, firstNavigationPath, routeTitle } from './navigationDomains';
import type { MenuProps } from 'antd';
import type { MenuRoute } from '@/router/menu';
import type { NavigationDomain } from './navigationDomains';
import styles from './dualSidebar.module.css';

export const PRIMARY_SIDER_WIDTH = 80;
export const SECONDARY_SIDER_WIDTH = 200;

interface DualSidebarProps {
  domains: NavigationDomain[];
  activeDomain?: NavigationDomain;
  selectedPath?: string;
  isPanelOpen: boolean;
  onTogglePanel: () => void;
  onSelectDomain: (domain: NavigationDomain) => void;
}

function menuItems(routes: MenuRoute[], selectedPath?: string): MenuProps['items'] {
  return routes.map((route) => {
    const icon =
      route.meta?.icon && route.meta.icon !== '#' ? <MenuIcon name={route.meta.icon} /> : undefined;
    return route.children?.length
      ? {
          key: route.path,
          label: routeTitle(route),
          icon,
          children: menuItems(route.children, selectedPath),
        }
      : {
          key: route.path,
          label: (
            <Link to={route.path} aria-current={route.path === selectedPath ? 'page' : undefined}>
              {routeTitle(route)}
            </Link>
          ),
          icon,
        };
  });
}

function SecondaryMenu({
  domain,
  selectedPath,
}: {
  domain: NavigationDomain;
  selectedPath?: string;
}) {
  const trail = findNavigationTrail(domain.routes, selectedPath);
  const activeParents = trail.slice(0, -1).map((route) => route.path);
  const [openState, setOpenState] = useState({ path: selectedPath, keys: activeParents });
  // 前进、后退、独立编辑页和深链都展开真实选中项；同一页面允许手动折叠。
  if (openState.path !== selectedPath) setOpenState({ path: selectedPath, keys: activeParents });
  const openKeys = openState.path === selectedPath ? openState.keys : activeParents;
  return (
    <nav aria-label={`${domain.title}二级导航`} className={styles.secondary}>
      <div className={styles.domainTitle}>{domain.title}</div>
      <Menu
        mode="inline"
        inlineIndent={14}
        items={menuItems(domain.routes, selectedPath)}
        selectedKeys={selectedPath ? [selectedPath] : []}
        openKeys={openKeys}
        onOpenChange={(keys) => setOpenState({ path: selectedPath, keys })}
        className={styles.secondaryMenu}
      />
    </nav>
  );
}

export function DualSidebar({
  domains,
  activeDomain,
  selectedPath,
  isPanelOpen,
  onTogglePanel,
  onSelectDomain,
}: DualSidebarProps) {
  return (
    <div className={styles.sidebar}>
      <nav aria-label="一级业务导航" className={styles.primary}>
        <div className={styles.domainList}>
          {domains.map((domain) => {
            const isActive = domain.key === activeDomain?.key;
            const path = firstNavigationPath(domain.routes);
            return (
              <Tooltip key={domain.key} title={domain.title} placement="right">
                {domain.hasPanel ? (
                  <button
                    type="button"
                    className={`${styles.domainButton} ${isActive ? styles.active : ''}`}
                    aria-label={domain.title}
                    aria-current={isActive ? 'true' : undefined}
                    aria-expanded={isActive && isPanelOpen}
                    onClick={() => onSelectDomain(domain)}
                  >
                    <MenuIcon
                      name={!domain.icon || domain.icon === '#' ? 'component' : domain.icon}
                    />
                    <span>{domain.title}</span>
                  </button>
                ) : (
                  <Link
                    to={path ?? '/index'}
                    className={`${styles.domainButton} ${isActive ? styles.active : ''}`}
                    aria-label={domain.title}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <MenuIcon
                      name={!domain.icon || domain.icon === '#' ? 'component' : domain.icon}
                    />
                    <span>{domain.title}</span>
                  </Link>
                )}
              </Tooltip>
            );
          })}
        </div>
        {activeDomain?.hasPanel && (
          <div className={styles.collapseArea}>
            <Tooltip title={isPanelOpen ? '收起二级菜单' : '展开二级菜单'} placement="right">
              <Button
                type="text"
                className={styles.collapseButton}
                aria-label={isPanelOpen ? '收起二级菜单' : '展开二级菜单'}
                aria-expanded={isPanelOpen}
                icon={isPanelOpen ? <MenuFoldOutlined /> : <MenuUnfoldOutlined />}
                onClick={onTogglePanel}
              />
            </Tooltip>
          </div>
        )}
      </nav>
      {isPanelOpen && activeDomain?.hasPanel && (
        <SecondaryMenu key={activeDomain.key} domain={activeDomain} selectedPath={selectedPath} />
      )}
    </div>
  );
}
