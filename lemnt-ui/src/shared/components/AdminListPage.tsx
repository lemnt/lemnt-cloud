import { PageContainer } from '@ant-design/pro-components';
import { useAdminPageBreadcrumb } from '@/shared/hooks/useAdminPageBreadcrumb';
import type { PageContainerProps } from '@ant-design/pro-components';

/** 列表页标题、面包屑和正文容器使用同一原生 PageContainer。 */
export function AdminListPage({ title, breadcrumb, className, ...props }: PageContainerProps) {
  const pageBreadcrumb = useAdminPageBreadcrumb(title);
  return (
    <PageContainer
      {...props}
      title={title || pageBreadcrumb.items?.at(-1)?.title}
      breadcrumb={breadcrumb ?? pageBreadcrumb}
      className={['admin-work-page', 'admin-list-page', className].filter(Boolean).join(' ')}
    />
  );
}
