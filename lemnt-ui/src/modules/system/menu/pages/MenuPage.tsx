import { useEffect, useRef, useState } from 'react';

import { App, Button, Popconfirm } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { useSession } from '@/stores/userStore';
import { systemStatusEnum } from '@/modules/system/constants';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePermission } from '@/shared/hooks/usePermission';
import { deleteMenu, getMenuList } from '../api/menuApi';
import { menuKeys } from '../hooks/menuKeys';
import { menuTree } from '../types';
import type { ActionType, ProColumns } from '@ant-design/pro-components';
import type { Menu, MenuQuery } from '../types';

export default function MenuPage() {
  const action = useRef<ActionType | undefined>(undefined);
  const navigate = useNavigate();
  const location = useLocation();
  const lastReload = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (location.state?.reloadFromEdit && location.key !== lastReload.current) {
      lastReload.current = location.key;
      action.current?.reload();
    }
  }, [location.key, location.state]);
  const [expanded, setExpanded] = useState<React.Key[]>([]);
  const [rowIds, setRowIds] = useState<number[]>([]);
  const { message } = App.useApp();
  const { can } = usePermission();
  const queryClient = useQueryClient();
  const initialize = useSession((state) => state.initialize);

  async function refreshMenus() {
    await queryClient.invalidateQueries({ queryKey: menuKeys.all });
    action.current?.reload();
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
            修改
          </Button>
        ),
        record.menuType !== 'F' && can('system:menu:add') && (
          <Button
            key="add"
            type="link"
            onClick={() => navigate(`/system/menu/edit?parentId=${record.menuId}`)}
          >
            新增子菜单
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
              删除
            </Button>
          </Popconfirm>
        ),
      ],
    },
  ];

  return (
    <AdminListPage title="菜单管理">
      <AdminProTable<Menu, MenuQuery>
        search={{ labelWidth: 'auto' }}
        rowKey="menuId"
        actionRef={action}
        columns={columns}
        scroll={{ x: 'max-content' }}
        pagination={false}
        expandable={{
          expandedRowKeys: expanded,
          onExpandedRowsChange: (keys) => setExpanded([...keys]),
        }}
        request={async (params) => {
          const filters = { menuName: params.menuName, status: params.status };
          const items = await queryClient.fetchQuery({
            queryKey: menuKeys.list(filters),
            queryFn: () => getMenuList(filters),
          });
          setRowIds(items.map((item) => item.menuId));
          return { data: menuTree(items), success: true };
        }}
        onRequestError={(error) => message.error(error.message)}
        toolBarRender={() => [
          can('system:menu:add') && (
            <Button key="add" type="primary" onClick={() => navigate('/system/menu/edit')}>
              新增
            </Button>
          ),
          <Button key="expand" onClick={() => setExpanded(expanded.length ? [] : rowIds)}>
            {expanded.length ? '折叠全部' : '展开全部'}
          </Button>,
        ]}
      />
    </AdminListPage>
  );
}
