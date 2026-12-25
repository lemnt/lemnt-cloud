import { Alert, Button, Result, Spin } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { withListSearch } from '@/shared/listContext/listContextMemory';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { usePermission } from '@/shared/hooks/usePermission';
import { getDiyPage } from '../api/diyApi';
import { DiyDesigner } from '../components/diy/DiyDesigner';
import { isDiyId } from '../components/diy/diyDocument';

const LIST_PATH = '/mall/promotion/diy';

export default function DiyDesignerPage() {
  const { can } = usePermission();
  const [params] = useSearchParams();
  const id = params.get('id') ?? '';
  const viewOnly = params.get('view') === '1';
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const allowed = can('mall:promotion:query');
  const editable = allowed && can('mall:promotion:update') && !viewOnly;
  const validId = isDiyId(id);
  const page = useQuery({
    queryKey: ['diy', 'page', id],
    queryFn: () => getDiyPage(id),
    enabled: allowed && validId,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const back = () =>
    navigate(
      allowed && page.data?.id === id
        ? withListSearch(listPath, { templateId: page.data.templateId })
        : listPath,
    );
  const title = editable ? '装修设计' : '装修草稿预览';
  if (!allowed)
    return (
      <AdminEditPage title={title} onBack={back}>
        <Result status="403" title="没有装修页面查询权限" />
      </AdminEditPage>
    );
  if (!validId)
    return (
      <AdminEditPage title={title} onBack={back}>
        <Result status="404" title="页面编号不合法" />
      </AdminEditPage>
    );
  if (!page.data && page.isError)
    return (
      <AdminEditPage title={title} onBack={back}>
        <Alert
          type="error"
          title="装修页面读取失败"
          description={String(page.error)}
          action={<Button onClick={() => void page.refetch()}>重试</Button>}
        />
      </AdminEditPage>
    );
  if (!page.data || (page.isFetching && !page.isFetchedAfterMount))
    return (
      <AdminEditPage title={title} onBack={back}>
        <Spin tip="正在读取页面…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  return (
    <DiyDesigner key={`${id}:${editable}`} page={page.data} editable={editable} onBack={back} />
  );
}
