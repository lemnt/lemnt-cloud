import { PageContainer } from '@ant-design/pro-components';
import { Breadcrumb } from 'antd';
import { useAdminPageBreadcrumb } from '@/shared/hooks/useAdminPageBreadcrumb';
import { useLayoutSettings } from '@/stores/layoutSettingsStore';
import type { PageContainerProps } from '@ant-design/pro-components';

/** 主菜单页复用顶栏定位，正文直接进入工作区；小屏或隐藏顶栏时保留紧凑路径。 */
export function AdminListPage({
  title,
  breadcrumb,
  className,
  extra,
  content,
  extraContent,
  children,
  ...props
}: PageContainerProps) {
  const pageBreadcrumb = useAdminPageBreadcrumb();
  const hideTopHeader = useLayoutSettings((state) => state.settings.headerRender === false);
  const trail =
    breadcrumb ?? (pageBreadcrumb.items?.length ? pageBreadcrumb : { items: [{ title }] });
  const accessibleTitle = title || trail.items?.at(-1)?.title;
  return (
    <PageContainer
      {...props}
      title={false}
      pageHeaderRender={false}
      className={['admin-work-page', 'admin-list-page', className].filter(Boolean).join(' ')}
    >
      {accessibleTitle && <h1 className="admin-visually-hidden">{accessibleTitle}</h1>}
      <div
        className={['admin-page-context', hideTopHeader && 'admin-page-context-visible']
          .filter(Boolean)
          .join(' ')}
      >
        <Breadcrumb {...trail} />
      </div>
      {(content || extraContent || extra) && (
        <div className="admin-page-tools">
          {(content || extraContent) && (
            <div className="admin-page-tools-content">
              {content}
              {extraContent}
            </div>
          )}
          {extra && <div className="admin-page-tools-actions">{extra}</div>}
        </div>
      )}
      {children}
    </PageContainer>
  );
}
