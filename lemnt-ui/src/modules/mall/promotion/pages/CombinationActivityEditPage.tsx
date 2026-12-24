import { PageContainer, ProForm } from '@ant-design/pro-components';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import * as api from '../api/combinationApi';
import {
  CombinationActivityForm,
  type CombinationForm,
} from '../components/CombinationActivityForm';
import type { CombinationActivity } from '../types';

const LIST_PATH = '/mall/promotion/combination-activity';

export function combinationEditorValues(loaded?: CombinationActivity): CombinationForm {
  return loaded
    ? {
        name: loaded.name,
        spuId: loaded.spuId,
        totalLimitCount: loaded.totalLimitCount,
        singleLimitCount: loaded.singleLimitCount,
        startTime: loaded.startTime,
        endTime: loaded.endTime,
        userSize: loaded.userSize,
        virtualGroup: loaded.virtualGroup ? 'true' : 'false',
        limitDuration: loaded.limitDuration,
        products: loaded.products,
      }
    : {
        name: '',
        spuId: '',
        totalLimitCount: 10,
        singleLimitCount: 1,
        startTime: '',
        endTime: '',
        userSize: 2,
        virtualGroup: 'false',
        limitDuration: 24,
        products: [{ skuId: '', combinationPrice: '' }],
      };
}

function CombinationActivityEditor({ id, viewOnly }: { id?: string; viewOnly: boolean }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const existing = id !== undefined;
  const allowed =
    can('mall:promotion:list') &&
    (existing ? can('mall:promotion:query') : !viewOnly && can('mall:promotion:create'));
  const detail = useQuery<CombinationActivity>({
    queryKey: ['combination', 'activity', id],
    queryFn: () => api.getCombinationActivity(id ?? ''),
    enabled: existing && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const loaded = detail.data;
  const editable =
    !viewOnly && (!existing || (can('mall:promotion:update') && loaded?.status === 0));
  const save = useMutation({
    mutationFn: async (values: CombinationForm) => {
      const payload = api.combinationPayload({
        ...values,
        virtualGroup: values.virtualGroup === 'true',
      });
      if (id !== undefined) await api.updateCombinationActivity(id, payload);
      else await api.createCombinationActivity(payload);
    },
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = `${existing ? (editable ? '编辑' : '查看') : '新增'}拼团活动`;
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(LIST_PATH)}>
      返回列表
    </Button>
  );
  if (!allowed) return <Result status="403" title="没有拼团活动操作权限" extra={back} />;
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
      <ProForm<CombinationForm>
        dateFormatter="string"
        initialValues={combinationEditorValues(loaded)}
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
              { queryKey: ['combination'], refetchType: 'none' },
              { throwOnError: true },
            );
          } catch {
            message.warning('操作成功，刷新失败，请重新加载');
          }
          navigate(LIST_PATH);
          return true;
        }}
      >
        <CombinationActivityForm readOnly={!editable} value={loaded} />
      </ProForm>
    </PageContainer>
  );
}

export default function CombinationActivityEditPage() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  const viewOnly = params.get('view') === '1';
  return (
    <CombinationActivityEditor key={`${id ?? 'new'}-${viewOnly}`} id={id} viewOnly={viewOnly} />
  );
}
