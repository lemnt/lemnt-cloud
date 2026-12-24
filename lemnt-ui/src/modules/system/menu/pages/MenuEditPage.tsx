import { AdminEditPage, AdminEditForm } from '@/shared/components/AdminEditPage';
import { useAdminListPath } from '@/shared/hooks/useAdminPageBreadcrumb';
import { Alert, App, Button, Result, Spin } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SystemStatus } from '@/modules/system/constants';
import { useSession } from '@/stores/userStore';
import { usePermission } from '@/shared/hooks/usePermission';
import { useStandaloneEditGuard } from '@/shared/hooks/useStandaloneEditGuard';
import { createMenu, getMenuDetail, getMenuList, updateMenu } from '../api/menuApi';
import { MenuForm } from '../components/MenuForm';
import { menuKeys } from '../hooks/menuKeys';
import { menuInput, menuParents } from '../types';
import type { CreateMenuRequest } from '../types';

const LIST_PATH = '/system/menu';

function numericId(raw: string | null, allowZero = false): number | undefined {
  if (raw === null || !/^(0|[1-9]\d*)$/.test(raw)) return undefined;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && (allowZero || parsed > 0) ? parsed : undefined;
}

function MenuEditor({ rawId, rawParent }: { rawId: string | null; rawParent: string | null }) {
  const navigate = useNavigate();
  const listPath = useAdminListPath(LIST_PATH);
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const initialize = useSession((state) => state.initialize);
  const id = numericId(rawId);
  const parentId = rawParent === null ? 0 : numericId(rawParent, true);
  const valid = (rawId === null || id !== undefined) && parentId !== undefined;
  const allowed =
    can('system:menu:list') &&
    (rawId === null ? can('system:menu:add') : can('system:menu:query') && can('system:menu:edit'));
  const items = useQuery({
    queryKey: menuKeys.list(),
    queryFn: () => getMenuList(),
    enabled: valid && allowed,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const detail = useQuery({
    queryKey: menuKeys.detail(id ?? 0),
    queryFn: () => getMenuDetail(id ?? 0),
    enabled: valid && allowed && id !== undefined,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const save = useMutation({
    mutationFn: (values: CreateMenuRequest) =>
      id === undefined
        ? createMenu(menuInput(values))
        : updateMenu({ ...menuInput(values), menuId: id }),
  });
  const guard = useStandaloneEditGuard(save.isPending);
  const title = id === undefined ? '新增菜单' : '修改菜单';
  const back = (
    <Button disabled={save.isPending} onClick={() => navigate(listPath)}>
      返回列表
    </Button>
  );
  if (!valid) return <Result status="404" title="无效菜单编号" extra={back} />;
  if (!allowed) return <Result status="403" title="没有菜单操作权限" extra={back} />;
  if (items.isError || (id !== undefined && detail.isError))
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Alert
          type="error"
          title="菜单读取失败"
          action={
            <Button
              onClick={() => {
                void items.refetch();
                if (id !== undefined) void detail.refetch();
              }}
            >
              重试
            </Button>
          }
        />
      </AdminEditPage>
    );
  if (
    items.isFetching ||
    (id !== undefined && detail.isFetching) ||
    items.isPending ||
    (id !== undefined && detail.isPending)
  )
    return (
      <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
        <Spin tip="正在读取菜单…">
          <div style={{ height: 160 }} />
        </Spin>
      </AdminEditPage>
    );
  if (id !== undefined && !detail.data)
    return <Result status="404" title="菜单不存在或已被删除" extra={back} />;
  const parents = menuParents(items.data ?? [], id);
  if (
    id === undefined &&
    parentId !== 0 &&
    !(items.data ?? []).some((item) => item.menuId === parentId && item.menuType !== 'F')
  )
    return <Result status="404" title="上级菜单不存在或不能添加子菜单" extra={back} />;
  const initial: CreateMenuRequest = detail.data
    ? menuInput(detail.data)
    : {
        menuName: '',
        parentId: parentId ?? 0,
        orderNum: 0,
        menuType: 'M',
        isFrame: '1',
        isCache: '0',
        visible: '0',
        status: SystemStatus.Normal,
        icon: '#',
      };
  return (
    <AdminEditPage title={title} onBack={() => navigate(listPath)} saving={save.isPending}>
      {guard.dialog}
      <AdminEditForm<CreateMenuRequest>
        initialValues={initial}
        omitNil={false}
        disabled={save.isPending}
        onValuesChange={guard.markDirty}
        submitter={{
          searchConfig: { submitText: '保存', resetText: '重置' },
          submitButtonProps: { loading: save.isPending },
          resetButtonProps: { disabled: save.isPending },
        }}
        onFinish={async (values) => {
          if (
            !allowed ||
            save.isPending ||
            !can(id === undefined ? 'system:menu:add' : 'system:menu:edit')
          )
            return false;
          try {
            const result = await save.mutateAsync({ ...initial, ...values });
            if (!result.data) throw new Error('菜单保存未成功');
          } catch (error) {
            message.error(String(error));
            return false;
          }
          guard.markSaved();
          message.success('保存成功');
          try {
            await cache.invalidateQueries({ queryKey: menuKeys.all });
            await cache.invalidateQueries({ queryKey: ['session', 'menus'] });
            await initialize();
          } catch {
            message.warning('菜单已保存，但导航刷新失败，请重新加载');
          }
          navigate(listPath, { state: { reloadFromEdit: true } });
          return true;
        }}
      >
        <MenuForm parents={parents} />
      </AdminEditForm>
    </AdminEditPage>
  );
}

export default function MenuEditPage() {
  const [params] = useSearchParams();
  const rawId = params.get('id');
  const rawParent = params.get('parentId');
  return (
    <MenuEditor key={JSON.stringify([rawId, rawParent])} rawId={rawId} rawParent={rawParent} />
  );
}
