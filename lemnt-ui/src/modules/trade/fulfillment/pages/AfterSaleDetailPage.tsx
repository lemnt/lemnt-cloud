import { Result } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { usePermission } from '@/shared/hooks/usePermission';
import { useBusinessBack, validBusinessKey } from '@/shared/components/BusinessDetailLink';
import AfterSaleDetailPanel from './AfterSaleDetailPanel';

export default function AfterSaleDetailPage() {
  const [params] = useSearchParams();
  const no = params.get('refundNo');
  const { can } = usePermission();
  const allowed = can('trade:after-sale:list') && can('trade:after-sale:query');
  const listPath = useAdminListPath('/trade/refund');
  const { back, backText } = useBusinessBack(listPath);
  return (
    <AdminEditPage title="售后详情" wide onBack={back} backText={backText}>
      {!allowed ? (
        <Result status="403" title="没有售后详情权限" />
      ) : !validBusinessKey('afterSale', no) ? (
        <Result status="404" title="售后单号不合法" />
      ) : (
        <AfterSaleDetailPanel key={no} no={no} />
      )}
    </AdminEditPage>
  );
}
