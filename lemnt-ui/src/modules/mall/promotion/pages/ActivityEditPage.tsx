import { AdminEditPage } from '@/shared/components/AdminEditPage';
import { AdminStepForm, type AdminStep } from '@/shared/components/AdminStepForm';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/promotionApi';
import { ActivityForm, activityEditorValues } from '../components/ActivityForm';
import { validatePromotionSelection } from '../components/PromotionSkuEditor';
import { usePromotionEditGuard } from '../hooks/usePromotionEditGuard';
import type {
  ActivityEditorValues,
  ActivityKind,
  RewardActivity,
  DiscountActivity,
} from '../types';

interface ActivityEditPageProps {
  kind: ActivityKind;
  id?: string;
  viewOnly: boolean;
}

/** 范围步骤只校验实际商品、分类编号；金额和赠券等业务规则仍在提交时校验。 */
export function validateRewardScope(values: ActivityEditorValues) {
  if (values.conditionType !== 'PRICE' && values.conditionType !== 'COUNT')
    throw Error('请选择满减条件');
  if (
    values.productScope !== 'ALL' &&
    values.productScope !== 'SPU_IDS' &&
    values.productScope !== 'CATEGORY_IDS'
  )
    throw Error('请选择商品范围');
  if (values.productScope !== 'ALL') {
    if (!Array.isArray(values.productScopeValues) || !values.productScopeValues.length)
      throw Error('请选择适用商品或分类');
    values.productScopeValues.forEach(api.activityId);
  }
}

function activitySteps(kind: ActivityKind): AdminStep<ActivityEditorValues>[] {
  const basic: AdminStep<ActivityEditorValues> = {
    title: '基本信息',
    fields: ['name', 'startTime', 'endTime', 'remark'],
  };
  return kind === 'reward'
    ? [
        basic,
        {
          title: '适用范围',
          fields: ['conditionType', 'productScope', 'productScopeValues'],
          validate: validateRewardScope,
        },
        { title: '阶梯优惠规则', fields: ['rules'] },
      ]
    : [
        basic,
        {
          title: '选择商品及已有SKU',
          fields: [],
          validate: (values) => validatePromotionSelection('discount', values.products),
        },
        { title: 'SKU批量折扣规则', fields: ['products'] },
      ];
}

function ActivityEditor({ kind, id, viewOnly }: ActivityEditPageProps) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const listPath = useAdminListPath(`/mall/promotion/${kind}-activity`);
  const label = kind === 'reward' ? '满减活动' : '折扣活动';
  const allowed =
    can('mall:promotion:list') &&
    (id ? can('mall:promotion:query') : !viewOnly && can('mall:promotion:create'));
  const detail = useQuery<RewardActivity | DiscountActivity>({
    queryKey: ['promotion', kind, 'detail', id],
    queryFn: () => (kind === 'reward' ? api.getReward(id ?? '') : api.getDiscount(id ?? '')),
    enabled: !!id && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const loaded = detail.data;
  const editable = !viewOnly && (!id || (can('mall:promotion:update') && loaded?.status === 0));
  const save = useMutation({
    mutationFn: async (values: ActivityEditorValues) => {
      if (kind === 'reward') {
        const payload = api.rewardPayload(values);
        if (id) await api.updateReward(id, payload);
        else await api.createReward(payload);
      } else {
        const payload = api.discountPayload(values);
        if (id) await api.updateDiscount(id, payload);
        else await api.createDiscount(payload);
      }
    },
  });
  const guard = usePromotionEditGuard(save.isPending);
  const title = `${id ? (editable ? '编辑' : '查看') : '新增'}${label}`;
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );
  if (!allowed) return <Result status="403" title="没有活动操作权限" extra={back} />;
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
        <ActivityForm kind={kind} value={loaded} readOnly />
      </AdminEditPage>
    );
  return (
    <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending} wide>
      {guard.dialog}
      <AdminStepForm<ActivityEditorValues>
        dateFormatter="string"
        initialValues={activityEditorValues(loaded)}
        disabled={!editable || save.isPending}
        steps={activitySteps(kind)}
        saving={save.isPending}
        onDirty={guard.markDirty}
        onFinish={async (values) => {
          if (
            save.isPending ||
            !editable ||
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
            await cache.invalidateQueries(
              { queryKey: ['promotion', kind] },
              { throwOnError: true },
            );
          } catch {
            message.warning('操作成功，刷新失败，请重新加载');
          }
          navigate(listPath);
          return true;
        }}
      >
        <ActivityForm kind={kind} value={loaded} readOnly={!editable} />
      </AdminStepForm>
    </AdminEditPage>
  );
}

function ActivityEditPage({ kind }: { kind: ActivityKind }) {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  const viewOnly = params.get('view') === '1';
  return (
    <ActivityEditor
      key={`${kind}-${id ?? 'new'}-${viewOnly}`}
      kind={kind}
      id={id}
      viewOnly={viewOnly}
    />
  );
}

export function RewardActivityEditPage() {
  return <ActivityEditPage kind="reward" />;
}

export function DiscountActivityEditPage() {
  return <ActivityEditPage kind="discount" />;
}
