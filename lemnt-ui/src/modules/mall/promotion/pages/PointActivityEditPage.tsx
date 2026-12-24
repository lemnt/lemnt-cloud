import { PageContainer, ProForm } from '@ant-design/pro-components';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import * as api from '../api/pointApi';
import { PointActivityForm } from '../components/PointActivityForm';
import type { PointActivity, PointActivitySave } from '../types';

const LIST_PATH = '/mall/promotion/point-activity';

export function pointEditorValues(loaded?: PointActivity): PointActivitySave {
  return loaded
    ? {
        spuId: loaded.spuId,
        remark: loaded.remark,
        sort: loaded.sort,
        products: loaded.products.map((row) => ({
          skuId: row.skuId,
          exchangeCount: row.exchangeCount,
          point: row.point,
          price: row.price,
          stock: row.stock,
        })),
      }
    : {
        spuId: '',
        remark: null,
        sort: 0,
        products: [{ skuId: '', exchangeCount: 1, point: 0, price: '0', stock: 1 }],
      };
}

function PointActivityEditor({ id, viewOnly }: { id?: string; viewOnly: boolean }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const existing = id !== undefined;
  const allowed =
    can('mall:promotion:list') &&
    (existing ? can('mall:promotion:query') : !viewOnly && can('mall:promotion:create'));
  const detail = useQuery<PointActivity>({
    queryKey: ['point', 'activity', id],
    queryFn: () => api.getPointActivity(id ?? ''),
    enabled: existing && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const loaded = detail.data;
  const editable =
    !viewOnly && (!existing || (can('mall:promotion:update') && loaded?.status === 0));
  const save = useMutation({
    mutationFn: async (values: PointActivitySave) => {
      const payload = api.pointPayload(values);
      if (id !== undefined) await api.updatePointActivity(id, payload);
      else await api.createPointActivity(payload);
    },
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = `${existing ? (editable ? '编辑' : '查看') : '新增'}积分活动`;
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(LIST_PATH)}>
      返回列表
    </Button>
  );
  if (!allowed) return <Result status="403" title="没有积分活动操作权限" extra={back} />;
  if (existing && detail.isError)
    return (
      <PageContainer title={title} extra={back}>
        <Alert
          type="error"
          title="详情读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      </PageContainer>
    );
  if (existing && (detail.isFetching || detail.isPending))
    return (
      <PageContainer title={title} extra={back}>
        <Spin tip="正在读取活动…">
          <div style={{ height: 160 }} />
        </Spin>
      </PageContainer>
    );
  if (existing && !loaded)
    return (
      <PageContainer title={title}>
        <Result status="404" title="活动不存在或已被删除" extra={back} />
      </PageContainer>
    );
  return (
    <PageContainer title={title} extra={back}>
      {guard.dialog}
      <ProForm<PointActivitySave>
        initialValues={pointEditorValues(loaded)}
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
            !can(existing ? 'mall:promotion:update' : 'mall:promotion:create') ||
            (existing && !can('mall:promotion:query'))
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
          try {
            await cache.invalidateQueries(
              { queryKey: ['point'], refetchType: 'none' },
              { throwOnError: true },
            );
          } catch {
            message.warning('操作成功，刷新失败，请重新加载');
          }
          navigate(LIST_PATH);
          return true;
        }}
      >
        <PointActivityForm readOnly={!editable} value={loaded} />
      </ProForm>
    </PageContainer>
  );
}

export default function PointActivityEditPage() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  const viewOnly = params.get('view') === '1';
  return <PointActivityEditor key={`${id ?? 'new'}-${viewOnly}`} id={id} viewOnly={viewOnly} />;
}
