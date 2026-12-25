import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useEffect, useRef, useState } from 'react';

import { Alert, App, Button, Popconfirm, Result } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminTreePanel, filterAdminTree, mapAdminTree } from '@/shared/components/AdminTreePanel';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { useSession } from '@/stores/userStore';
import { systemStatusEnum } from '@/modules/system/constants';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePermission } from '@/shared/hooks/usePermission';
import { deleteMenu, getMenuList } from '../api/menuApi';
import { menuKeys } from '../hooks/menuKeys';
import { menuTree } from '../types';
import type { ProColumns } from '@ant-design/pro-components';
import type { Menu, MenuQuery } from '../types';

export default function MenuPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const lastReload = useRef<string | undefined>(undefined);
  const [expanded, setExpanded] = useState<React.Key[]>([]);
  const [filters, setFilters] = useAdminListState<MenuQuery>('filters', {});
  const [selectedMenu, setSelectedMenu] = useAdminListState<string | undefined>(
    'selectedMenu',
    undefined,
  );
  const { message } = App.useApp();
  const { can } = usePermission();
  const queryClient = useQueryClient();
  const initialize = useSession((state) => state.initialize);
  const list = useQuery({
    queryKey: menuKeys.list(filters),
    queryFn: () => getMenuList(filters),
    enabled: can('system:menu:list'),
  });
  const refetchList = list.refetch;
  const tree = menuTree(list.data ?? []);
  const rowIds = (list.data ?? []).map((row) => row.menuId);

  useEffect(() => {
    if (location.state?.reloadFromEdit && location.key !== lastReload.current) {
      lastReload.current = location.key;
      void refetchList();
    }
  }, [location.key, location.state, refetchList]);
  async function refreshMenus() {
    await queryClient.invalidateQueries({ queryKey: menuKeys.all });
    await list.refetch();
    await queryClient.invalidateQueries({ queryKey: ['session', 'menus'] });
    try {
      await initialize();
    } catch (error) {
      message.error(`菜单已保存，但导航刷新失败：${String(error)}`);
    }
  }

  const remove = useMutation({ mutationFn: deleteMenu });

  const columns: ProColumns<Menu>[] = [
    { title: '菜单名称', dataIndex: 'menuName' },
    {
      title: '类型',
      dataIndex: 'menuType',
      search: false,
      valueEnum: { M: '目录', C: '菜单', F: '按钮' },
    },
    { title: '排序', dataIndex: 'orderNum', search: false },
    { title: '权限标识', dataIndex: 'perms', search: false },
    { title: '组件注册键', dataIndex: 'component', search: false },
    {
      title: '状态',
      dataIndex: 'status',
      valueEnum: systemStatusEnum,
    },
    {
      title: '操作',
      valueType: 'option',
      render: (_, record) => [
        can('system:menu:edit') && can('system:menu:query') && (
          <Button
            key="edit"
            type="link"
            onClick={() => navigate(`/system/menu/edit?id=${record.menuId}`)}
          >
            {LIST_ACTION.edit}
          </Button>
        ),
        record.menuType !== 'F' && can('system:menu:add') && (
          <Button
            key="add"
            type="link"
            onClick={() => navigate(`/system/menu/edit?parentId=${record.menuId}`)}
          >
            {LIST_ACTION.addChildMenu}
          </Button>
        ),
        can('system:menu:remove') && (
          <Popconfirm
            key="remove"
            title="确认删除该菜单？"
            onConfirm={async () => {
              try {
                await remove.mutateAsync(record.menuId);
                message.success('删除成功');
                await refreshMenus();
              } catch (error) {
                message.error(String(error));
              }
            }}
          >
            <Button type="link" danger disabled={remove.isPending}>
              {LIST_ACTION.remove}
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];

  if (!can('system:menu:list')) return <Result status="403" title="没有菜单列表权限" />;
  return (
    <AdminListPage title="菜单管理">
      {list.isError && (
        <Alert
          type="error"
          title="菜单读取失败"
          action={<Button onClick={() => void list.refetch()}>重试</Button>}
        />
      )}
      <AdminTreePanel
        title="菜单树"
        nodes={mapAdminTree(
          tree,
          (row) => String(row.menuId),
          (row) => row.menuName,
        )}
        selected={selectedMenu}
        onSelect={setSelectedMenu}
        loading={list.isLoading}
      >
        <AdminProTable<Menu, MenuQuery>
          rememberContext="main"
          search={{ labelWidth: 'auto' }}
          rowKey="menuId"
          columns={columns}
          scroll={{ x: 'max-content' }}
          pagination={false}
          expandable={{
            expandedRowKeys: expanded,
            onExpandedRowsChange: (keys) => setExpanded([...keys]),
          }}
          loading={list.isFetching}
          dataSource={filterAdminTree(tree, selectedMenu, (row) => String(row.menuId))}
          onSubmit={(params) => {
            setSelectedMenu(undefined);
            setFilters({
              menuName: typeof params.menuName === 'string' ? params.menuName : undefined,
              status: typeof params.status === 'string' ? params.status : undefined,
            });
          }}
          onReset={() => {
            setSelectedMenu(undefined);
            setFilters({});
          }}
          toolBarRender={() => [
            can('system:menu:add') && (
              <Button key="add" type="primary" onClick={() => navigate('/system/menu/edit')}>
                新增菜单
              </Button>
            ),
            <Button key="expand" onClick={() => setExpanded(expanded.length ? [] : rowIds)}>
              {expanded.length ? '折叠全部' : '展开全部'}
            </Button>,
          ]}
        />
      </AdminTreePanel>
    </AdminListPage>
  );
}
