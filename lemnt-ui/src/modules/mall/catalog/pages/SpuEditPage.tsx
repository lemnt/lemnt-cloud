import { Alert, Button, Result, Spin } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuDetail } from '../api/catalogApi';
import { catalogKeys } from '../hooks/catalogKeys';
import { initialSpuValues, SpuEditor } from '../components/SpuEditor';

function EditorRoute({ id }: { id?: string }) {
  const navigate = useNavigate();
  const listPath = useAdminListPath('/mall/spu');
  const { can } = usePermission();
  const allowed =
    can('product:spu:list') &&
    (id === undefined
      ? can('product:spu:add')
      : can('product:spu:edit') && can('product:spu:query'));
  const validId = id === undefined || /^[1-9]\d*$/.test(id);
  const detail = useQuery({
    queryKey: catalogKeys.spu(id ?? ''),
    queryFn: () => getSpuDetail(id!),
    enabled: id !== undefined && allowed && validId,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: 0,
  });
  const back = () => navigate(listPath);
  const title = id === undefined ? '新增商品' : '修改商品';
  if (!allowed)
    return (
      <AdminEditPage title={title} onBack={back}>
        <Result status="403" title="没有商品操作权限" />
      </AdminEditPage>
    );
  if (!validId)
    return (
      <AdminEditPage title={title} onBack={back}>
        <Result status="404" title="商品编号无效" />
      </AdminEditPage>
    );
  if (id !== undefined && (detail.isFetching || detail.isPending))
    return (
      <AdminEditPage title={title} onBack={back}>
        <Spin tip="正在读取商品…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (id !== undefined && detail.isError)
    return (
      <AdminEditPage title={title} onBack={back}>
        <Alert
          type="error"
          title="商品详情读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      </AdminEditPage>
    );
  if (detail.data?.status === 'RECYCLED')
    return (
      <AdminEditPage title={title} onBack={back}>
        <Result status="warning" title="商品已进入回收站，请先恢复" />
      </AdminEditPage>
    );
  let initial;
  try {
    initial = initialSpuValues(detail.data);
  } catch (reason) {
    return (
      <AdminEditPage title={title} onBack={back}>
        <Alert type="error" title="无法安全编辑商品" description={String(reason)} />
      </AdminEditPage>
    );
  }
  return <SpuEditor value={detail.data} initial={initial} onBack={back} />;
}

export default function SpuEditPage() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  return <EditorRoute key={id ?? 'new'} id={id} />;
}
