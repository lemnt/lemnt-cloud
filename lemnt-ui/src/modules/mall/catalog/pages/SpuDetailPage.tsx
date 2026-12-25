import { Result } from 'antd';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { useBusinessBack } from '@/shared/components/BusinessDetailLink';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { usePermission } from '@/shared/hooks/usePermission';
import { SpuDetailContent } from '../components/SpuDetailContent';

export default function SpuDetailPage() {
  const [params] = useSearchParams();
  const id = params.get('id');
  const navigate = useNavigate();
  const listPath = useAdminListPath('/mall/spu');
  const { back, backText } = useBusinessBack(listPath);
  const { can } = usePermission();
  const allowed = can('product:spu:list') && can('product:spu:query');
  return (
    <AdminEditPage title="商品详情与库存" onBack={back} backText={backText} wide>
      {!allowed ? (
        <Result status="403" title="没有商品详情权限" />
      ) : !id || !/^[1-9]\d*$/.test(id) ? (
        <Result status="404" title="商品编号无效" />
      ) : (
        <SpuDetailContent
          key={id}
          id={id}
          onEdit={() => navigate(`/mall/spu/edit?id=${encodeURIComponent(id)}`)}
        />
      )}
    </AdminEditPage>
  );
}
