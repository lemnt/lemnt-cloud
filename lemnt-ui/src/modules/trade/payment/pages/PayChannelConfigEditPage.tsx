import { AdminEditPage, AdminEditForm } from '@/shared/components/AdminEditPage';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import * as api from '../api/payConfigApi';
import { PayChannelConfigForm, payChannelEditorValues } from '../components/PayChannelConfigForm';

const LIST_PATH = '/trade/pay-channels';
const PREFIX = 'trade:pay-channel';

interface PayChannelConfigEditorProps {
  id: string | null;
  viewOnly: boolean;
}

function PayChannelConfigEditor({ id, viewOnly }: PayChannelConfigEditorProps) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const isEditing = id !== null;
  const allowed =
    can(PREFIX + ':list') &&
    (isEditing ? can(PREFIX + ':query') : !viewOnly && can(PREFIX + ':create'));
  const editable = !viewOnly && (!isEditing || can(PREFIX + ':update'));
  const canListApps = can('trade:pay-app:list');
  const detail = useQuery({
    queryKey: [PREFIX, 'detail', id],
    queryFn: () => api.getPayChannel(id ?? ''),
    enabled: isEditing && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
  const apps = useQuery({
    queryKey: ['trade-pay-app', 'options'],
    queryFn: () => api.getPayApps({ pageNum: 1, pageSize: 100 }),
    enabled: allowed && canListApps,
  });
  const save = useMutation({
    mutationFn: (values: api.PayChannelValues) => api.savePayChannel(id, values),
    // 渠道配置可能含密钥，离开页面后不保留这次提交的变量。
    gcTime: 0,
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = (isEditing ? (editable ? '编辑' : '查看') : '新增') + '渠道配置';
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );
  if (!allowed) return <Result status="403" title="没有支付渠道配置操作权限" extra={back} />;
  if (isEditing && detail.isError)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Alert
          type="error"
          title="详情读取失败，未打开编辑表单"
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      </AdminEditPage>
    );
  if (isEditing && (detail.isPending || detail.isFetching))
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Spin tip="正在读取详情…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (isEditing && !detail.data)
    return <Result status="404" title="渠道配置不存在或已删除" extra={back} />;
  const appOptions = (canListApps ? (apps.data?.records ?? []) : []).map((row) => ({
    value: row.id,
    label: row.name + '（' + row.appKey + '）',
  }));
  const appsReady = isEditing || (canListApps && apps.isSuccess);
  if (!editable && detail.data)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)}>
        <PayChannelConfigForm value={detail.data} appOptions={appOptions} readOnly />
      </AdminEditPage>
    );
  return (
    <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
      {guard.dialog}
      {!isEditing && !canListApps && (
        <Alert type="warning" title="读取所属应用需要支付应用列表权限，暂不能保存" />
      )}
      {!isEditing && canListApps && !apps.isSuccess && (
        <Alert
          type={apps.isError ? 'error' : 'info'}
          title={apps.isError ? '支付应用读取失败，暂不能保存' : '正在读取支付应用…'}
          action={apps.isError ? <Button onClick={() => apps.refetch()}>重试</Button> : undefined}
        />
      )}
      <AdminEditForm<api.PayChannelValues>
        initialValues={payChannelEditorValues(detail.data)}
        disabled={!editable || save.isPending}
        onValuesChange={guard.markDirty}
        submitter={
          editable
            ? {
                searchConfig: { submitText: '保存', resetText: '重置' },
                submitButtonProps: { loading: save.isPending, disabled: !appsReady },
                resetButtonProps: { disabled: save.isPending },
              }
            : false
        }
        onFinish={async (values) => {
          if (
            save.isPending ||
            !allowed ||
            !editable ||
            !appsReady ||
            !can(PREFIX + (isEditing ? ':update' : ':create'))
          )
            return false;
          try {
            await save.mutateAsync(values);
          } catch {
            save.reset();
            // 避免把服务端配置解析异常中潜在的密钥文本展示出来。
            message.error('渠道配置保存失败，请检查配置及输入值后重试');
            return false;
          }
          guard.markSaved();
          message.success('已保存');
          try {
            await cache.invalidateQueries({ queryKey: [PREFIX] }, { throwOnError: true });
          } catch {
            message.warning('操作已成功，刷新失败请重试');
          }
          save.reset();
          navigate(listPath);
          return true;
        }}
      >
        <PayChannelConfigForm value={detail.data} appOptions={appOptions} readOnly={!editable} />
      </AdminEditForm>
    </AdminEditPage>
  );
}

export default function PayChannelConfigEditPage() {
  const [params] = useSearchParams();
  const id = params.get('id');
  const viewOnly = params.get('view') === '1';
  return <PayChannelConfigEditor key={String(id) + '-' + viewOnly} id={id} viewOnly={viewOnly} />;
}
