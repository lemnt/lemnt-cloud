import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminStepForm } from '@/shared/components/AdminStepForm';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/seckillApi';
import { SeckillActivityForm } from '../components/SeckillActivityForm';
import { validatePromotionSelection } from '../components/PromotionSkuEditor';
import { usePromotionEditGuard } from '../hooks/usePromotionEditGuard';
import type { SeckillActivity, SeckillActivitySave } from '../types';

const LIST_PATH = '/mall/promotion/seckill-activity';

export function seckillEditorValues(loaded?: SeckillActivity): SeckillActivitySave {
  return loaded
    ? {
        spuId: loaded.spuId,
        name: loaded.name,
        remark: loaded.remark,
        startTime: loaded.startTime,
        endTime: loaded.endTime,
        sort: loaded.sort,
        configIds: loaded.configIds,
        totalLimitCount: loaded.totalLimitCount,
        singleLimitCount: loaded.singleLimitCount,
        products: loaded.products.map((item) => ({
          skuId: item.skuId,
          seckillPrice: item.seckillPrice,
          stock: item.stock,
          expectedStock: item.stock,
        })),
      }
    : {
        spuId: '',
        name: '',
        remark: null,
        startTime: '',
        endTime: '',
        sort: 0,
        configIds: [],
        totalLimitCount: 1,
        singleLimitCount: 1,
        products: [],
      };
}

/** 与最终 API 校验保持一致，并接受日期控件尚未格式化的 Dayjs 原值。 */
export function validateSeckillSchedule(values: { startTime: unknown; endTime: unknown }) {
  const timestamp = (value: unknown) =>
    typeof value === 'string' ? Date.parse(value.replace(' ', 'T')) : Number(value ?? NaN);
  const start = timestamp(values.startTime);
  const end = timestamp(values.endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    throw Error('结束时间必须晚于开始时间');
}

function SeckillActivityEditor({ id, viewOnly }: { id?: string; viewOnly: boolean }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const allowed =
    can('mall:promotion:list') &&
    (id ? can('mall:promotion:query') : !viewOnly && can('mall:promotion:create'));
  const configs = useQuery({
    queryKey: ['seckill', 'config', 'options'],
    queryFn: api.getSeckillConfigList,
    enabled: allowed && can('mall:promotion:query'),
  });
  const detail = useQuery<SeckillActivity>({
    queryKey: ['seckill', 'activity', id],
    queryFn: () => api.getSeckillActivity(id ?? ''),
    enabled: !!id && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const loaded = detail.data;
  const editable = !viewOnly && (!id || (can('mall:promotion:update') && loaded?.status === 0));
  const save = useMutation({
    mutationFn: async (values: SeckillActivitySave) => {
      validatePromotionSelection('seckill', values.products, values.spuId);
      const payload = api.activityPayload(values);
      if (id) await api.updateSeckillActivity(id, payload);
      else await api.createSeckillActivity(payload);
    },
  });
  const guard = usePromotionEditGuard(save.isPending);
  const title = `${id ? (editable ? '编辑' : '查看') : '新增'}秒杀活动`;
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );
  if (!allowed) return <Result status="403" title="没有秒杀活动操作权限" extra={back} />;
  if (id && !loaded && detail.isError)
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
  if (id && !loaded && detail.isPending)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending} wide>
        <Spin tip="正在读取活动…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (id && !loaded)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending} wide>
        <Result status="404" title="活动不存在或已被删除" extra={back} />
      </AdminEditPage>
    );
  if (!editable && loaded)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} wide>
        <SeckillActivityForm readOnly value={loaded} configs={configs.data ?? []} />
      </AdminEditPage>
    );
  return (
    <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending} wide>
      {guard.dialog}
      {editable && !can('mall:promotion:query') && (
        <Alert type="warning" title="读取秒杀时段需要活动查询权限，暂不能保存" />
      )}
      {editable && can('mall:promotion:query') && !configs.isSuccess && (
        <Alert
          type={configs.isError ? 'error' : 'info'}
          title={configs.isError ? '秒杀时段读取失败，暂不能保存' : '正在读取秒杀时段…'}
          action={
            configs.isError ? <Button onClick={() => configs.refetch()}>重试</Button> : undefined
          }
        />
      )}
      <AdminStepForm<SeckillActivitySave>
        dateFormatter="string"
        initialValues={seckillEditorValues(loaded)}
        disabled={!editable || save.isPending}
        saving={save.isPending}
        saveDisabled={!can('mall:promotion:query') || !configs.isSuccess}
        onDirty={guard.markDirty}
        steps={[
          {
            title: '基本信息',
            fields: ['name', 'startTime', 'endTime', 'remark'],
            validate: validateSeckillSchedule,
          },
          {
            title: '商品与SKU',
            fields: ['spuId'],
            validate: (values) =>
              validatePromotionSelection('seckill', values.products, values.spuId),
          },
          {
            title: '时段与秒杀规则',
            fields: ['configIds', 'sort', 'totalLimitCount', 'singleLimitCount', 'products'],
            validate: (values) =>
              validatePromotionSelection('seckill', values.products, values.spuId),
          },
        ]}
        onFinish={async (values) => {
          if (
            save.isPending ||
            !editable ||
            !configs.isSuccess ||
            !can('mall:promotion:query') ||
            !can(id ? 'mall:promotion:update' : 'mall:promotion:create')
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
            await cache.invalidateQueries({ queryKey: ['seckill'] }, { throwOnError: true });
          } catch {
            message.warning('操作成功，刷新失败，请重新加载');
          }
          navigate(listPath);
          return true;
        }}
      >
        <SeckillActivityForm readOnly={!editable} value={loaded} configs={configs.data ?? []} />
      </AdminStepForm>
    </AdminEditPage>
  );
}

export default function SeckillActivityEditPage() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  const viewOnly = params.get('view') === '1';
  return <SeckillActivityEditor key={`${id ?? 'new'}-${viewOnly}`} id={id} viewOnly={viewOnly} />;
}
