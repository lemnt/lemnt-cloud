import { AdminEditPage, AdminEditForm } from '@/shared/components/AdminEditPage';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SystemStatus } from '@/modules/system/constants';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import { createUser, getUserDetail, updateUser } from '../api/userApi';
import { UserForm } from '../components/UserForm';
import { useUserDepartmentField } from '../hooks/useUserDepartmentField';
import { userKeys } from '../hooks/userKeys';
import { userUpdateInput } from '../types';
import type { UserFormValues } from '../types';

const LIST_PATH = '/system/user';

interface UserEditorProps {
  rawId?: string;
}

function UserEditor({ rawId }: UserEditorProps) {
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const { can } = usePermission();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const id = rawId === undefined ? undefined : Number(rawId);
  // 现有系统管理 API 使用安全整数编号；非法或超范围 URL 不得误触发新增。
  const validId = rawId === undefined || (/^[1-9]\d*$/.test(rawId) && Number.isSafeInteger(id));
  const allowed =
    can('system:user:list') &&
    can('system:user:query') &&
    (id === undefined ? can('system:user:add') : id !== 1 && can('system:user:edit'));
  const detail = useQuery({
    queryKey: userKeys.detail(id),
    queryFn: () => getUserDetail(id),
    enabled: validId && allowed,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { departments, departmentFieldProps } = useUserDepartmentField(validId && allowed, true);
  const save = useMutation({
    mutationFn: (values: UserFormValues) =>
      id === undefined
        ? createUser({ ...values, password: values.password ?? '' })
        : updateUser(userUpdateInput(id, values)),
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = id === undefined ? '新增用户' : '修改用户';
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );
  if (!validId) return <Result status="404" title="用户编号无效" extra={back} />;
  if (!allowed) return <Result status="403" title="没有用户操作权限" extra={back} />;
  if (detail.isError || departments.isError)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Alert
          type="error"
          title="用户信息或组织选项读取失败"
          description={String(detail.error ?? departments.error)}
          action={
            <Button
              onClick={() => {
                if (detail.isError) void detail.refetch();
                if (departments.isError) void departments.refetch();
              }}
            >
              重试
            </Button>
          }
        />
      </AdminEditPage>
    );
  if (detail.isPending || detail.isFetching || departments.isPending)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Spin tip="正在读取用户信息…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  const formData = detail.data;
  if (!formData || (id !== undefined && formData.detail?.userId !== id))
    return <Result status="404" title="用户不存在或选项信息不完整" extra={back} />;
  return (
    <AdminEditPage
      title={title}
      subTitle="管理账号资料、部门与角色配置"
      onBack={() => navigate(listPath)}
      saving={save.isPending}
    >
      {guard.dialog}
      <AdminEditForm<UserFormValues>
        initialValues={{
          sex: '2',
          status: SystemStatus.Normal,
          ...(id !== undefined ? formData.detail : undefined),
          roleIds: formData.roleIds ?? [],
          postIds: formData.postIds ?? [],
        }}
        disabled={save.isPending}
        scrollToFirstError
        onValuesChange={guard.markDirty}
        submitter={{
          searchConfig: { submitText: '保存', resetText: '重置' },
          submitButtonProps: { loading: save.isPending },
          resetButtonProps: { disabled: save.isPending },
        }}
        onFinish={async (values) => {
          if (
            save.isPending ||
            !can('system:user:list') ||
            !can('system:user:query') ||
            !(id === undefined ? can('system:user:add') : id !== 1 && can('system:user:edit'))
          )
            return false;
          try {
            const result = await save.mutateAsync(values);
            if (!result.data) throw new Error('用户保存未成功');
          } catch (error) {
            message.error(String(error));
            return false;
          }
          guard.markSaved();
          message.success('保存成功');
          try {
            await queryClient.invalidateQueries({ queryKey: userKeys.all }, { throwOnError: true });
          } catch {
            message.warning('保存成功，刷新失败，请重新加载');
          }
          navigate(listPath, { state: { reloadFromEdit: true } });
          return true;
        }}
      >
        <UserForm
          isEdit={id !== undefined}
          formData={formData}
          departmentFieldProps={departmentFieldProps}
        />
      </AdminEditForm>
    </AdminEditPage>
  );
}

export default function UserEditPage() {
  const [params] = useSearchParams();
  const rawId = params.get('id') ?? undefined;
  return <UserEditor key={rawId ?? 'new'} rawId={rawId} />;
}
