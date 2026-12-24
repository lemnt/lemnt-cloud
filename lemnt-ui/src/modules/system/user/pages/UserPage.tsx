import { LIST_ACTION } from '@/shared/components/listActions';
import { useEffect, useRef, useState } from 'react';
import { ProFormText } from '@ant-design/pro-components';
import { App, Button, Dropdown, Popconfirm } from 'antd';
import type { MenuProps } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { SystemStatus, systemStatusEnum } from '@/modules/system/constants';
import { usePermission } from '@/shared/hooks/usePermission';
import {
  deleteUser,
  getUserList,
  resetUserPassword,
  updateUserStatus,
  unlockUser,
} from '../api/userApi';
import { userKeys } from '../hooks/userKeys';
import { UserRoles } from '../components/UserRoles';
import { UserDetail } from '../components/UserDetail';
import { AdminModalForm as ModalForm } from '@/shared/components/AdminModalForm';
import type { ActionType, ProColumns } from '@ant-design/pro-components';
import type { User } from '../types';
import { passwordRules } from '../constants';
import { useUserDepartmentField } from '../hooks/useUserDepartmentField';

export default function UserPage() {
  const unlockOperation = useRef(false);
  const action = useRef<ActionType | undefined>(undefined);
  const [selected, setSelected] = useState<number[]>([]);
  const [passwordUser, setPasswordUser] = useState<User>();
  const [roleUser, setRoleUser] = useState<User>();
  const [detailUserId, setDetailUserId] = useState<number>();
  const { can } = usePermission();
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const consumedLocation = useRef(location.key);
  useEffect(() => {
    if (consumedLocation.current === location.key) return;
    consumedLocation.current = location.key;
    // 列表可能保活，保存回跳时重新读取当前分页而不丢失过滤条件。
    if (location.state?.reloadFromEdit) void action.current?.reload();
  }, [location.key, location.state]);
  const { departments, departmentFieldProps } = useUserDepartmentField();
  const remove = useMutation({ mutationFn: deleteUser });
  const status = useMutation({
    mutationFn: (user: User) =>
      updateUserStatus(
        user.userId,
        user.status === SystemStatus.Normal ? SystemStatus.Disabled : SystemStatus.Normal,
      ),
  });
  const unlock = useMutation({ mutationFn: unlockUser });
  const password = useMutation({
    mutationFn: (values: { userId: number; password: string }) =>
      resetUserPassword(values.userId, values.password),
  });

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: userKeys.all });
    setSelected([]);
    action.current?.reload();
  }
  async function handleDelete(ids: number[]) {
    try {
      await remove.mutateAsync(ids);
      message.success('删除成功');
      await refresh();
    } catch (error) {
      message.error(String(error));
    }
  }
  function renderUserActions(user: User) {
    if (user.userId === 1) return [];
    const items: MenuProps['items'] = [];
    if (can('system:user:query') && can('system:user:edit')) {
      items.push({
        key: 'roles',
        label: '分配角色',
        onClick: () => setRoleUser(user),
      });
    }
    if (can('system:user:edit')) {
      const statusLabel = user.status === SystemStatus.Normal ? '停用' : '启用';
      items.push({
        key: 'status',
        label: statusLabel,
        disabled: status.isPending,
        onClick: () => {
          modal.confirm({
            title: `确认${statusLabel}该用户？`,
            onOk: async () => {
              try {
                await status.mutateAsync(user);
                message.success('状态已更新');
                await refresh();
              } catch (error) {
                message.error(String(error));
              }
            },
          });
        },
      });
      items.push({
        key: 'unlock',
        label: '解锁',
        disabled: unlock.isPending,
        onClick: () => {
          modal.confirm({
            title: '确认清除该用户的登录失败次数限制？',
            onOk: async () => {
              if (unlockOperation.current) return;
              unlockOperation.current = true;
              try {
                if (!(await unlock.mutateAsync(user.userName)).data) throw new Error('解锁未成功');
                message.success('用户已解锁');
              } catch (error) {
                message.error(String(error));
              } finally {
                unlockOperation.current = false;
              }
            },
          });
        },
      });
    }
    if (can('system:user:resetPwd')) {
      items.push({
        key: 'password',
        label: '重置密码',
        onClick: () => setPasswordUser(user),
      });
    }
    if (can('system:user:remove')) {
      items.push({
        key: 'delete',
        label: LIST_ACTION.remove,
        danger: true,
        disabled: remove.isPending,
        onClick: () => {
          modal.confirm({
            title: '确认删除该用户？',
            okButtonProps: { danger: true },
            onOk: () => handleDelete([user.userId]),
          });
        },
      });
    }
    return [
      can('system:user:edit') && can('system:user:query') && (
        <Button
          key="edit"
          type="link"
          onClick={() => navigate(`/system/user/edit?id=${user.userId}`)}
        >
          {LIST_ACTION.edit}
        </Button>
      ),
      items.length > 0 && (
        <Dropdown key="more" trigger={['click']} menu={{ items }}>
          <Button type="link" aria-label={`用户 ${user.userName} 更多操作`}>
            {LIST_ACTION.more}
          </Button>
        </Dropdown>
      ),
    ];
  }
  const columns: ProColumns<User>[] = [
    {
      title: '用户信息',
      key: 'userInfo',
      dataIndex: 'userName',
      search: false,
      render: (_, user) => {
        const entity = (
          <AdminEntityCell
            title={user.nickName || user.userName}
            description={`${user.userName} · ID ${user.userId}`}
            image={user.avatar ?? null}
            compact
          />
        );
        return can('system:user:query') ? (
          <Button
            type="link"
            className="admin-entity-link"
            onClick={() => setDetailUserId(user.userId)}
          >
            {entity}
          </Button>
        ) : (
          entity
        );
      },
    },
    { title: '用户账号', dataIndex: 'userName', hideInTable: true },
    { title: '部门', dataIndex: ['dept', 'deptName'], search: false },
    {
      title: '部门筛选',
      dataIndex: 'deptId',
      hideInTable: true,
      valueType: 'treeSelect',
      fieldProps: departmentFieldProps,
    },
    { title: '手机号', dataIndex: 'phonenumber' },
    {
      title: '状态',
      dataIndex: 'status',
      valueEnum: systemStatusEnum,
    },
    { title: '创建时间', dataIndex: 'createTime', valueType: 'dateTime', search: false },
    { title: '创建时间', dataIndex: 'dateRange', valueType: 'dateRange', hideInTable: true },
    {
      title: '操作',
      valueType: 'option',
      width: 136,
      fixed: 'right',
      render: (_, user) => renderUserActions(user),
    },
  ];

  return (
    <AdminListPage title="用户管理">
      {departments.error && (
        <Button onClick={() => departments.refetch()}>部门加载失败，点击重试</Button>
      )}
      <AdminProTable<User>
        search={{ labelWidth: 'auto' }}
        scroll={{ x: 1100 }}
        rowKey="userId"
        actionRef={action}
        columns={columns}
        rowSelection={{
          selectedRowKeys: selected,
          onChange: (keys) => setSelected(keys.map(Number)),
          getCheckboxProps: (user) => ({ disabled: user.userId === 1 }),
        }}
        request={async (params) => {
          const range = params.dateRange as string[] | undefined;
          const filters = {
            pageNum: params.current,
            pageSize: params.pageSize,
            userName: params.userName,
            phonenumber: params.phonenumber,
            status: params.status,
            deptId: params.deptId,
            beginTime: range?.[0] ? `${range[0]}T00:00:00` : undefined,
            endTime: range?.[1] ? `${range[1]}T23:59:59` : undefined,
          };
          return queryClient.fetchQuery({
            queryKey: userKeys.list(filters),
            queryFn: () => getUserList(filters),
            // 查询、重置和手动刷新都应读取最新用户资料。
            staleTime: 0,
          });
        }}
        onRequestError={(error) => message.error(error.message)}
        toolBarRender={() => [
          can('system:user:add') && can('system:user:query') && (
            <Button key="add" type="primary" onClick={() => navigate('/system/user/edit')}>
              新增用户
            </Button>
          ),
          can('system:user:remove') && (
            <Popconfirm
              key="remove"
              title="确认删除所选用户？"
              disabled={!selected.length}
              onConfirm={() => handleDelete(selected)}
            >
              <Button danger disabled={!selected.length} loading={remove.isPending}>
                批量删除
              </Button>
            </Popconfirm>
          ),
        ]}
      />
      {passwordUser && (
        <ModalForm<{ password: string }>
          width={520}
          description="设置新的登录密码，请妥善保存并通知账号使用者"
          open
          title={`重置 ${passwordUser.userName} 的密码`}
          modalProps={{ destroyOnHidden: true, mask: { closable: false } }}
          onOpenChange={(open) => {
            if (!open) setPasswordUser(undefined);
          }}
          submitter={{ submitButtonProps: { loading: password.isPending } }}
          onFinish={async (values) => {
            try {
              await password.mutateAsync({
                userId: passwordUser.userId,
                password: values.password,
              });
              message.success('密码已重置');
              setPasswordUser(undefined);
              return true;
            } catch (error) {
              message.error(String(error));
              return false;
            }
          }}
        >
          <ProFormText.Password name="password" label="新密码" rules={passwordRules} />
        </ModalForm>
      )}
      {roleUser && (
        <UserRoles user={roleUser} onClose={() => setRoleUser(undefined)} onSuccess={refresh} />
      )}
      {detailUserId !== undefined && (
        <UserDetail
          key={detailUserId}
          userId={detailUserId}
          onClose={() => setDetailUserId(undefined)}
        />
      )}
    </AdminListPage>
  );
}
