import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminStepForm } from '@/shared/components/AdminStepForm';
import { validatePromotionSelection } from '../components/PromotionSkuEditor';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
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
        products: [],
      };
}

/** 分步验证读取原始日期（Dayjs），最终提交仍由 ProForm 转换为后端字符串。 */
export function validateCombinationSchedule(
  values: Pick<CombinationForm, 'startTime' | 'endTime'>,
) {
  const timestamp = (value: unknown) => {
    if (typeof value === 'string') return Date.parse(value.replace(' ', 'T'));
    return value && typeof value === 'object' ? Number(value) : Number.NaN;
  };
  const start = timestamp(values.startTime);
  const end = timestamp(values.endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    throw Error('结束时间必须晚于开始时间');
}

function CombinationActivityEditor({ id, viewOnly }: { id?: string; viewOnly: boolean }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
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
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );
  if (!allowed) return <Result status="403" title="没有拼团活动操作权限" extra={back} />;
  if (existing && detail.isError)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending} wide>
        <Alert
          type="error"
          title="详情读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      </AdminEditPage>
    );
  if (existing && (detail.isFetching || detail.isPending))
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending} wide>
        <Spin tip="正在读取活动…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (existing && !loaded)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending} wide>
        <Result status="404" title="活动不存在或已被删除" extra={back} />
      </AdminEditPage>
    );
  if (!editable && loaded)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} wide>
        <CombinationActivityForm readOnly value={loaded} />
      </AdminEditPage>
    );
  return (
    <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending} wide>
      {guard.dialog}
      <AdminStepForm<CombinationForm>
        dateFormatter="string"
        initialValues={combinationEditorValues(loaded)}
        disabled={!editable || save.isPending}
        steps={[
          {
            title: '基本信息',
            fields: ['name', 'startTime', 'endTime'],
            validate: validateCombinationSchedule,
          },
          {
            title: '选择商品与SKU',
            fields: ['spuId'],
            validate: (values) =>
              validatePromotionSelection('combination', values.products, values.spuId),
          },
          {
            title: '拼团规则',
            fields: [
              'userSize',
              'virtualGroup',
              'limitDuration',
              'totalLimitCount',
              'singleLimitCount',
              'products',
            ],
          },
        ]}
        saving={save.isPending}
        onDirty={guard.markDirty}
        onFinish={async (values) => {
          if (
            save.isPending ||
            !editable ||
            !can(existing ? 'mall:promotion:update' : 'mall:promotion:create') ||
            (existing && !can('mall:promotion:query'))
          )
            return false;
          try {
            validatePromotionSelection('combination', values.products, values.spuId);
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
          navigate(listPath);
          return true;
        }}
      >
        <CombinationActivityForm readOnly={!editable} value={loaded} />
      </AdminStepForm>
    </AdminEditPage>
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
