import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminStepForm } from '@/shared/components/AdminStepForm';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import { getSpuDetail } from '../../catalog/api/catalogApi';
import * as api from '../api/bargainApi';
import { BargainActivityDetails } from '../components/BargainActivityDetails';
import { BargainActivityForm } from '../components/BargainActivityForm';
import type { BargainActivity, BargainActivitySave } from '../types';

const LIST_PATH = '/mall/promotion/bargain-activity';

export function bargainEditorValues(loaded?: BargainActivity): BargainActivitySave {
  return loaded
    ? {
        name: loaded.name,
        startTime: loaded.startTime,
        endTime: loaded.endTime,
        spuId: loaded.spuId,
        skuId: loaded.skuId,
        bargainFirstPrice: loaded.bargainFirstPrice,
        bargainMinPrice: loaded.bargainMinPrice,
        stock: loaded.stock,
        expectedStock: loaded.stock,
        helpMaxCount: loaded.helpMaxCount,
        bargainCount: loaded.bargainCount,
        totalLimitCount: loaded.totalLimitCount,
        randomMinPrice: loaded.randomMinPrice,
        randomMaxPrice: loaded.randomMaxPrice,
      }
    : {
        name: '',
        startTime: '',
        endTime: '',
        spuId: '',
        skuId: '',
        bargainFirstPrice: '',
        bargainMinPrice: '',
        stock: 1,
        helpMaxCount: 3,
        bargainCount: 1,
        totalLimitCount: 1,
        randomMinPrice: '',
        randomMaxPrice: '',
      };
}

/** 分步校验读取未格式化的表单值，日期字段可能仍是 Dayjs；保存仍由 ProForm 格式化。 */
export function bargainStepValues(
  values: Omit<BargainActivitySave, 'startTime' | 'endTime'> & {
    startTime: unknown;
    endTime: unknown;
  },
): BargainActivitySave {
  function format(value: unknown): string {
    if (typeof value === 'string') return value;
    if (
      value &&
      typeof value === 'object' &&
      'format' in value &&
      typeof value.format === 'function'
    ) {
      const formatted: unknown = value.format('YYYY-MM-DD HH:mm:ss');
      if (typeof formatted === 'string') return formatted;
    }
    return '';
  }
  return { ...values, startTime: format(values.startTime), endTime: format(values.endTime) };
}

function BargainActivityEditor({ id, viewOnly }: { id?: string; viewOnly: boolean }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const existing = id !== undefined;
  const allowed =
    can('mall:promotion:list') &&
    (existing ? can('mall:promotion:query') : !viewOnly && can('mall:promotion:create'));
  const detail = useQuery({
    queryKey: ['bargain', 'activity', id],
    queryFn: () => api.getBargainActivity(id ?? ''),
    enabled: existing && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const loaded = detail.data;
  const editable =
    !viewOnly && (!existing || (can('mall:promotion:update') && loaded?.status === 0));
  const save = useMutation({
    mutationFn: async (values: BargainActivitySave) => {
      const payload = api.bargainPayload(values);
      await validateProduct(payload);
      if (id !== undefined) await api.updateBargainActivity(id, payload);
      else await api.createBargainActivity(payload);
    },
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = `${existing ? (editable ? '编辑' : '查看') : '新增'}砍价活动`;
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );

  async function validateProduct(values: BargainActivitySave) {
    const spuId = api.bargainId(values.spuId);
    const skuId = api.bargainId(values.skuId);
    // 未改变原活动的商品/SKU 时，仍允许只有活动修改权限的人员调整其他规则。
    if (loaded?.spuId === spuId && loaded.skuId === skuId) return;
    if (!can('product:spu:query') || (loaded?.spuId !== spuId && !can('product:spu:list')))
      throw Error('更换商品需要商品列表权限，选择SKU需要商品详情权限');
    const product = await cache.fetchQuery({
      queryKey: ['bargain', 'spu', spuId],
      queryFn: () => getSpuDetail(spuId),
      staleTime: 15_000,
    });
    if (!product.skus.some((sku) => sku.id === skuId))
      throw Error('请从所选商品的已有SKU中选择一个规格');
  }

  if (!allowed) return <Result status="403" title="没有砍价活动操作权限" extra={back} />;
  if (existing && detail.isError)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)}>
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
      <AdminEditPage title={title} onBack={() => navigate(listPath)}>
        <Spin tip="正在读取活动…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (existing && !loaded)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)}>
        <Result status="404" title="活动不存在或已被删除" extra={back} />
      </AdminEditPage>
    );
  if (!editable && loaded)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)}>
        <BargainActivityDetails value={loaded} />
      </AdminEditPage>
    );

  return (
    <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
      {guard.dialog}
      <AdminStepForm<BargainActivitySave>
        steps={[
          {
            title: '活动基本信息',
            fields: ['name', 'startTime', 'endTime'],
            validate: (values) => {
              api.validateBargainBasics(bargainStepValues(values));
            },
          },
          {
            title: '选择商品与规格',
            fields: ['spuId', 'skuId'],
            validate: validateProduct,
          },
          {
            title: '砍价、助力与库存规则',
            fields: [
              'bargainFirstPrice',
              'bargainMinPrice',
              'randomMinPrice',
              'randomMaxPrice',
              'helpMaxCount',
              'bargainCount',
              'totalLimitCount',
              'stock',
            ],
            validate: (values) => {
              api.bargainPayload(bargainStepValues(values));
            },
          },
        ]}
        dateFormatter="string"
        initialValues={bargainEditorValues(loaded)}
        disabled={!editable || save.isPending}
        saving={save.isPending}
        onDirty={guard.markDirty}
        onFinish={async (values) => {
          if (
            save.isPending ||
            !editable ||
            !can('mall:promotion:list') ||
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
              { queryKey: ['bargain'], refetchType: 'none' },
              { throwOnError: true },
            );
          } catch {
            message.warning('操作成功，刷新失败，请重新加载');
          }
          navigate(listPath);
          return true;
        }}
      >
        <BargainActivityForm value={loaded} />
      </AdminStepForm>
    </AdminEditPage>
  );
}

export default function BargainActivityEditPage() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  const viewOnly = params.get('view') === '1';
  return <BargainActivityEditor key={`${id ?? 'new'}-${viewOnly}`} id={id} viewOnly={viewOnly} />;
}
