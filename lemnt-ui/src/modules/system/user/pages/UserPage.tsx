import { useEffect, useRef, useState } from 'react';
import { PageContainer, ProFormText, ProTable } from '@ant-design/pro-components';
import { App, Button, Popconfirm } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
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
  const { message } = App.useApp();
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
  const columns: ProColumns<User>[] = [
    { title: '用户编号', dataIndex: 'userId', search: false },
    {
      title: '用户账号',
      dataIndex: 'userName',
      render: (_, user) =>
        can('system:user:query') ? (
          <Button type="link" onClick={() => setDetailUserId(user.userId)}>
            {user.userName}
          </Button>
        ) : (
          user.userName
        ),
    },
    { title: '用户昵称', dataIndex: 'nickName', search: false },
    { title: '部门', dataIndex: ['dept', 'deptName'], search: false },
    {
      title: '部门筛选',
      dataIndex: 'deptId',
      hideInTable: true,
      valueType: 'treeSelect',
      fieldProps: departmentFieldProps,
    },
    { title: '手机号码', dataIndex: 'phonenumber' },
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
      render: (_, user) =>
        user.userId === 1
          ? []
          : [
              can('system:user:edit') && can('system:user:query') && (
                <Button
                  key="edit"
                  type="link"
                  onClick={() => navigate(`/system/user/edit?id=${user.userId}`)}
                >
                  修改
                </Button>
              ),
              can('system:user:query') && can('system:user:edit') && (
                <Button key="roles" type="link" onClick={() => setRoleUser(user)}>
                  分配角色
                </Button>
              ),
              can('system:user:edit') && (
                <Popconfirm
                  key="status"
                  title={`确认${user.status === SystemStatus.Normal ? '停用' : '启用'}该用户？`}
                  onConfirm={async () => {
                    try {
                      await status.mutateAsync(user);
                      message.success('状态已更新');
                      await refresh();
                    } catch (error) {
                      message.error(String(error));
                    }
                  }}
                >
                  <Button type="link" disabled={status.isPending}>
                    {user.status === SystemStatus.Normal ? '停用' : '启用'}
                  </Button>
                </Popconfirm>
              ),
              can('system:user:edit') && (
                <Popconfirm
                  key="unlock"
                  title="确认清除该用户的登录失败次数限制？"
                  onConfirm={async () => {
                    if (unlockOperation.current) return;
                    unlockOperation.current = true;
                    try {
                      if (!(await unlock.mutateAsync(user.userName)).data)
                        throw new Error('解锁未成功');
                      message.success('用户已解锁');
                    } catch (error) {
                      message.error(String(error));
                    } finally {
                      unlockOperation.current = false;
                    }
                  }}
                >
                  <Button type="link" disabled={unlock.isPending}>
                    解锁
                  </Button>
                </Popconfirm>
              ),
              can('system:user:resetPwd') && (
                <Button key="password" type="link" onClick={() => setPasswordUser(user)}>
                  重置密码
                </Button>
              ),
              can('system:user:remove') && (
                <Popconfirm
                  key="delete"
                  title="确认删除该用户？"
                  onConfirm={() => handleDelete([user.userId])}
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
    <PageContainer title={false}>
      {departments.error && (
        <Button onClick={() => departments.refetch()}>部门加载失败，点击重试</Button>
      )}
      <ProTable<User>
        search={{ labelWidth: 'auto' }}
        scroll={{ x: 'max-content' }}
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
              新增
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
    </PageContainer>
  );
}
