import { AdminEditPage, AdminEditForm } from '@/shared/components/AdminEditPage';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { PickUpStoreDetails } from '../components/PickUpStoreDetails';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import * as api from '../api/pickUpApi';
import { PickUpStoreForm, storeFormPayload, storeFormValues } from '../components/PickUpStoreForm';
import type { StoreForm } from '../components/PickUpStoreForm';

const LIST_PATH = '/trade/pick-up-store';

function PickUpStoreEditor({ id, viewOnly }: { id?: string; viewOnly: boolean }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const allowed =
    can('trade:pick-up-store:list') &&
    (id ? can('trade:pick-up-store:query') : !viewOnly && can('trade:pick-up-store:create'));
  const editable = !viewOnly && (!id || can('trade:pick-up-store:update'));
  const detail = useQuery({
    queryKey: ['pickup', 'stores', 'detail', id],
    queryFn: () => api.getStore(id ?? ''),
    enabled: !!id && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: async (values: StoreForm) => {
      const data = storeFormPayload(values);
      if (id) await api.updateStore(id, data);
      else await api.createStore(data);
    },
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = id ? (editable ? '编辑门店' : '查看门店') : '新增门店';
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );
  if (!allowed) return <Result status="403" title="没有自提门店操作权限" extra={back} />;
  if (id && detail.isError && !detail.isFetching && !save.isSuccess)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Alert
          type="error"
          title="详情读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      </AdminEditPage>
    );
  if (
    id &&
    !save.isSuccess &&
    (detail.isPending || (detail.isFetching && !detail.isFetchedAfterMount))
  )
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Spin tip="正在读取门店…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (id && !detail.data)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Result status="404" title="门店不存在或已被删除" extra={back} />
      </AdminEditPage>
    );
  if (!editable && detail.data)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)}>
        <PickUpStoreDetails value={detail.data} />
      </AdminEditPage>
    );
  return (
    <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
      {guard.dialog}
      <AdminEditForm<StoreForm>
        initialValues={storeFormValues(detail.data)}
        disabled={!editable || save.isPending}
        onValuesChange={guard.markDirty}
        submitter={
          editable
            ? {
                searchConfig: { submitText: '保存', resetText: '重置' },
                submitButtonProps: { loading: save.isPending },
                resetButtonProps: { disabled: save.isPending },
              }
            : false
        }
        onFinish={async (values) => {
          if (
            save.isPending ||
            !editable ||
            !can(id ? 'trade:pick-up-store:update' : 'trade:pick-up-store:create')
          )
            return false;
          try {
            await save.mutateAsync(values);
          } catch (error) {
            message.error(String(error));
            return false;
          }
          guard.markSaved();
          message.success('已保存');
          await cache.invalidateQueries({
            queryKey: ['pickup', 'stores', 'detail'],
            refetchType: 'none',
          });
          try {
            await cache.invalidateQueries(
              { queryKey: ['pickup', 'stores', 'page'] },
              { throwOnError: true },
            );
          } catch {
            message.warning('操作成功，刷新失败，请重新加载');
          }
          navigate(listPath);
          return true;
        }}
      >
        <PickUpStoreForm />
      </AdminEditForm>
    </AdminEditPage>
  );
}

export default function PickUpStoreEditPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const id = params.get('id') ?? undefined;
  const viewOnly = params.get('view') === '1';
  if (id !== undefined && (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n))
    return (
      <Result
        status="error"
        title="编号不合法"
        extra={<Button onClick={() => navigate(listPath)}>返回列表</Button>}
      />
    );
  return <PickUpStoreEditor key={`${id ?? 'new'}-${viewOnly}`} id={id} viewOnly={viewOnly} />;
}
