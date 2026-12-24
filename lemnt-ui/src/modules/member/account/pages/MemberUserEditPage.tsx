import { AdminEditPage, AdminEditForm } from '@/shared/components/AdminEditPage';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getAreas } from '@/modules/system/area/api/areaApi';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import * as api from '../api/memberApi';
import { MemberProfileForm } from '../components/MemberProfileForm';
import { memberId } from '../memberDecoders';
import { memberKeys } from '../types';
import type { MemberProfile, MemberProfileValues } from '../types';

const LIST_PATH = '/member/user';

function valuesOf(profile: MemberProfile): MemberProfileValues {
  return {
    mobile: profile.mobile,
    nickname: profile.nickname,
    name: profile.name,
    sex: profile.sex ?? 0,
    birthday: profile.birthday,
    avatar: profile.avatar,
    email: profile.email,
    areaId: profile.areaId,
    status: profile.status,
    mark: profile.mark,
  };
}

function MemberUserEditor({ id }: { id?: string }) {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const allowed = can('member:user:query') && can('member:user:update');
  const detail = useQuery({
    queryKey: memberKeys.detail(id),
    queryFn: () => api.getMember(id!),
    enabled: !!id && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const areas = useQuery({
    queryKey: ['system-area-tree'],
    queryFn: getAreas,
    enabled: !!id && allowed,
    staleTime: Infinity,
  });
  const save = useMutation({
    mutationFn: async (values: MemberProfileValues) => {
      if (!id || !can('member:user:query') || !can('member:user:update'))
        throw Error('没有会员资料操作权限');
      // 地区接口失败时只保存其它字段，不覆盖服务端原地区。
      return api.updateMember(id, {
        ...values,
        areaId: areas.isSuccess ? values.areaId : undefined,
      });
    },
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );

  if (!allowed) return <Result status="403" title="没有会员资料编辑权限" extra={back} />;
  if (!id) return <Result status="404" title="会员编号不合法" extra={back} />;
  if (detail.isError)
    return (
      <AdminEditPage title="编辑会员资料" onBack={() => navigate(listPath)} saving={save.isPending}>
        <Alert
          type="error"
          title="会员资料读取失败"
          description={String(detail.error)}
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      </AdminEditPage>
    );
  if (!detail.data || (detail.isFetching && !detail.isFetchedAfterMount))
    return (
      <AdminEditPage title="编辑会员资料" onBack={() => navigate(listPath)} saving={save.isPending}>
        <Spin tip="正在读取会员资料…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );

  return (
    <AdminEditPage title="编辑会员资料" onBack={() => navigate(listPath)} saving={save.isPending}>
      {guard.dialog}
      <AdminEditForm<MemberProfileValues>
        dateFormatter="string"
        initialValues={valuesOf(detail.data)}
        disabled={save.isPending}
        scrollToFirstError
        onValuesChange={guard.markDirty}
        submitter={{
          searchConfig: { submitText: '保存', resetText: '重置' },
          submitButtonProps: { loading: save.isPending },
          resetButtonProps: { disabled: save.isPending },
        }}
        onFinish={async (values) => {
          if (save.isPending || !can('member:user:query') || !can('member:user:update'))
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
            await cache.invalidateQueries({ queryKey: memberKeys.all }, { throwOnError: true });
          } catch {
            message.warning('保存成功，但列表刷新失败，请手动刷新');
          }
          navigate(listPath);
          return true;
        }}
      >
        <MemberProfileForm
          areas={areas.data}
          areasLoading={areas.isFetching}
          areasError={areas.isError}
          onRetryAreas={() => areas.refetch()}
        />
      </AdminEditForm>
    </AdminEditPage>
  );
}

export default function MemberUserEditPage() {
  const [params] = useSearchParams();
  let id: string | undefined;
  try {
    id = memberId(params.get('id'));
  } catch {
    id = undefined;
  }
  return <MemberUserEditor key={id ?? 'invalid'} id={id} />;
}
