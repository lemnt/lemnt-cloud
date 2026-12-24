import { AdminEditPage, AdminEditForm } from '@/shared/components/AdminEditPage';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SystemStatus } from '@/modules/system/constants';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import { createRole, getRoleDetail, getRoleMenus, updateRole } from '../api/roleApi';
import { RoleForm } from '../components/RoleForm';
import { roleKeys } from '../hooks/roleKeys';
import { permissionIds } from '../types';
import type { CreateRoleRequest } from '../types';

const LIST_PATH = '/system/role';

interface RoleEditorProps {
  rawId?: string;
}

function RoleEditor({ rawId }: RoleEditorProps) {
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const { can } = usePermission();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const id = rawId === undefined ? undefined : Number(rawId);
  // 现有系统管理 API 使用安全整数编号；不能将不合法 URL 或超范围编号作为新增处理。
  const validId = rawId === undefined || (/^[1-9]\d*$/.test(rawId) && Number.isSafeInteger(id));
  const allowed =
    can('system:role:list') &&
    (id === undefined
      ? can('system:role:add')
      : id !== 1 && can('system:role:query') && can('system:role:edit'));
  const detail = useQuery({
    queryKey: roleKeys.detail(id ?? 0),
    queryFn: () => getRoleDetail(id ?? 0),
    enabled: validId && allowed && id !== undefined,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const tree = useQuery({
    queryKey: roleKeys.menus(id),
    queryFn: () => getRoleMenus(id),
    enabled: validId && allowed,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: (values: CreateRoleRequest) =>
      id === undefined ? createRole(values) : updateRole({ ...values, roleId: id }),
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = id === undefined ? '新增角色' : '修改角色';
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );
  if (!validId) return <Result status="404" title="角色编号无效" extra={back} />;
  if (!allowed) return <Result status="403" title="没有角色操作权限" extra={back} />;
  if (detail.isError || tree.isError)
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Alert
          title="角色信息或菜单权限读取失败"
          type="error"
          action={
            <Button
              onClick={() => {
                if (id !== undefined && detail.isError) void detail.refetch();
                if (tree.isError) void tree.refetch();
              }}
            >
              重试
            </Button>
          }
          description={String(detail.error ?? tree.error)}
        />
      </AdminEditPage>
    );
  if (
    tree.isPending ||
    tree.isFetching ||
    (id !== undefined && (detail.isPending || detail.isFetching))
  )
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Spin tip="正在读取角色信息…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (!tree.data || (id !== undefined && detail.data?.roleId !== id))
    return <Result status="404" title="角色不存在或权限信息不完整" extra={back} />;
  const nodes = tree.data.menus;
  const initial: CreateRoleRequest = {
    roleName: detail.data?.roleName ?? '',
    roleKey: detail.data?.roleKey ?? '',
    roleSort: detail.data?.roleSort ?? 0,
    dataScope: detail.data?.dataScope ?? '1',
    status: detail.data?.status ?? SystemStatus.Normal,
    menuIds: tree.data.checkedKeys,
  };
  return (
    <AdminEditPage
      title={title}
      subTitle="配置角色信息与权限范围"
      onBack={() => navigate(listPath)}
      saving={save.isPending}
    >
      {guard.dialog}
      <AdminEditForm<CreateRoleRequest>
        initialValues={initial}
        disabled={save.isPending}
        onValuesChange={guard.markDirty}
        scrollToFirstError
        submitter={{
          searchConfig: { submitText: '保存', resetText: '重置' },
          submitButtonProps: { loading: save.isPending },
          resetButtonProps: { disabled: save.isPending },
        }}
        onFinish={async (values) => {
          if (
            save.isPending ||
            !can('system:role:list') ||
            !(id === undefined
              ? can('system:role:add')
              : id !== 1 && can('system:role:query') && can('system:role:edit'))
          )
            return false;
          try {
            const result = await save.mutateAsync({
              ...initial,
              ...values,
              menuIds: permissionIds(values.menuIds ?? [], nodes),
            });
            if (!result.data) throw new Error('角色保存未成功');
          } catch (error) {
            message.error(String(error));
            return false;
          }
          guard.markSaved();
          message.success('保存成功');
          try {
            await queryClient.invalidateQueries({ queryKey: roleKeys.all }, { throwOnError: true });
          } catch {
            message.warning('保存成功，刷新失败，请重新加载');
          }
          navigate(listPath, { state: { reloadFromEdit: true } });
          return true;
        }}
      >
        <RoleForm disabled={save.isPending} nodes={nodes} />
      </AdminEditForm>
    </AdminEditPage>
  );
}

export default function RoleEditPage() {
  const [params] = useSearchParams();
  const rawId = params.get('id') ?? undefined;
  return <RoleEditor key={rawId ?? 'new'} rawId={rawId} />;
}
