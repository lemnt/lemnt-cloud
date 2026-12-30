import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useSession } from '@/stores/userStore';
import { homeShortcuts } from '@/modules/home/homeNavigation';
import { MemberQuickLink } from '../components/MemberQuickLink';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { getAreas } from '@/modules/system/area/api/areaApi';
import { useState } from 'react';
import {
  ProFormText,
  ProFormDigit,
  ProFormSelect,
  type ProColumns,
} from '@ant-design/pro-components';
import { Alert, App, Button, Result, Space } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { businessDetailPath } from '@/shared/components/BusinessDetailLink';
import { memberTagsText } from '../memberProfileSummary';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/memberApi';
import MemberStatisticsDrawer from './MemberStatisticsDrawer';
import { memberKeys, memberSexLabels } from '../types';
import type { MemberProfile, MemberUserPageQuery } from '../types';

type ActionKind = 'points' | 'level' | 'group' | 'tags';
interface Action {
  kind: ActionKind;
  row?: MemberProfile;
  requestNo: string;
}
interface Values {
  delta: number;
  reason: string;
  levelId?: string;
  groupId?: string;
  tagIds?: string[];
  expectedTagIds?: string[];
}
const labels: Record<ActionKind, string> = {
  points: '调整积分',
  level: '调整等级',
  group: '设置分组',
  tags: '设置标签',
};
const permissions: Record<ActionKind, string> = {
  points: 'member:user:update-point',
  level: 'member:user:update-level',
  group: 'member:user:update',
  tags: 'member:user:update',
};
export default function MemberUserPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const menus = useSession((state) => state.menus);
  const walletPath = homeShortcuts(menus, ['trade/wallet/index'])[0]?.path;
  const [query, setQuery] = useAdminListState<MemberUserPageQuery>('query', {
    pageNum: 1,
    pageSize: 20,
  });
  const [selected, setSelected] = useState<MemberProfile[]>([]);
  const [bulk, setBulk] = useState<{ kind: 'group' | 'tags'; members: MemberProfile[] }>();
  const [uncertain, setUncertain] = useState(false);
  const bulkGroup = can('member:user:update') && can('member:group:query');
  const bulkTags = can('member:user:update') && can('member:tag:query');
  const [statisticsOpen, setStatisticsOpen] = useState(false);
  const [action, setAction] = useState<Action>();
  const [frozen, setFrozen] = useState<Values>();
  const users = useQuery({
    queryKey: memberKeys.users(query),
    queryFn: () => api.getMembers(query),
    enabled: can('member:user:query'),
  });
  const areas = useQuery({
    queryKey: ['system-area-tree'],
    queryFn: getAreas,
    enabled: can('member:user:query') && statisticsOpen,
    staleTime: Infinity,
  });
  const levels = useQuery({
    queryKey: memberKeys.metadata('levels'),
    queryFn: () => api.getMetadata('levels'),
    enabled: can('member:user:query') && can('member:level:query'),
  });
  const groups = useQuery({
    queryKey: memberKeys.metadata('groups'),
    queryFn: () => api.getMetadata('groups'),
    enabled: can('member:user:query') && can('member:group:query'),
  });
  const tags = useQuery({
    queryKey: memberKeys.metadata('tags'),
    queryFn: () => api.getMetadata('tags'),
    enabled: can('member:user:query') && can('member:tag:query'),
  });
  const selectedTags = useQuery({
    queryKey: [...memberKeys.detail(action?.row?.id), 'tags'],
    queryFn: () => api.getMemberTags(action!.row!.id),
    enabled: action?.kind === 'tags' && !!action.row && can('member:user:query'),
  });
  const mutation = useMutation({
    mutationFn: async ({ operation, v }: { operation: Action; v: Values }) => {
      if (!can(permissions[operation.kind])) throw Error('没有操作权限');
      const id = operation.row?.id;
      switch (operation.kind) {
        case 'points':
          return api.adjustMember(id!, operation.kind, {
            delta: v.delta,
            reason: v.reason,
            requestNo: operation.requestNo,
          });
        case 'level':
          return api.assignMemberLevel(id!, v.levelId || null, operation.requestNo, v.reason);
        case 'group':
          return api.assignMemberGroup(id!, v.groupId || null);
        case 'tags':
          if (!v.expectedTagIds) throw Error('原有标签未加载，请关闭重试');
          return api.assignMemberTags(id!, v.tagIds ?? [], v.expectedTagIds);
      }
    },
  });
  function open(kind: ActionKind, row?: MemberProfile) {
    setFrozen(undefined);
    setAction({ kind, row, requestNo: crypto.randomUUID() });
  }
  const lookup = action?.kind === 'level' ? levels : action?.kind === 'group' ? groups : tags;
  const needsLookup = !!action && ['level', 'group', 'tags'].includes(action.kind);
  const lookupAllowed =
    action?.kind === 'level'
      ? can('member:level:query')
      : action?.kind === 'group'
        ? can('member:group:query')
        : can('member:tag:query');
  const selectedRows = selected.filter((v) => users.data?.records.some((r) => r.id === v.id));
  const selectionReady =
    selectedRows.length > 0 && selectedRows.length <= 20 && users.isSuccess && !users.isFetching;
  const resetQuery = (next: MemberUserPageQuery) => {
    setSelected([]);
    setQuery(next);
  };
  const bulkOptions = bulk?.kind === 'group' ? groups : tags;
  const bulkAllowed = bulk?.kind === 'group' ? bulkGroup : bulkTags;
  const columns: ProColumns<MemberProfile>[] = [
    {
      title: '会员编号',
      dataIndex: 'id',
      order: 3,
      hideInTable: true,
      fieldProps: { maxLength: 19 },
    },
    { title: '昵称', dataIndex: 'nickname', order: 5, hideInTable: true },
    {
      title: '标签（任一命中）',
      dataIndex: 'tagIds',
      hideInTable: true,
      valueType: 'select',
      fieldProps: {
        mode: 'multiple',
        options: (tags.data ?? []).map((v) => ({ label: v.name, value: v.id })),
        disabled: !can('member:tag:query'),
      },
    },
    {
      title: '注册时间范围',
      dataIndex: 'createRange',
      hideInTable: true,
      valueType: 'dateTimeRange',
    },
    {
      title: '登录时间范围',
      dataIndex: 'loginRange',
      hideInTable: true,
      valueType: 'dateTimeRange',
    },
    {
      title: '会员信息',
      key: 'memberEntity',
      dataIndex: 'nickname',
      width: 222,
      search: false,
      render: (_, row) => (
        <MemberQuickLink
          id={row.id}
          brief={{
            id: row.id,
            nickname: row.nickname || row.name || `会员 ${row.id}`,
            avatar: row.avatar,
          }}
          showIdLabel
        />
      ),
    },
    { title: '手机号', dataIndex: 'mobile', order: 4, width: 116 },
    {
      title: '会员等级',
      dataIndex: 'levelId',
      hideInTable: true,
      valueType: 'select',
      fieldProps: {
        options: (levels.data ?? []).map((v) => ({ label: v.name, value: v.id })),
        disabled: !can('member:level:query'),
      },
    },
    {
      title: '等级/标签',
      key: 'classification',
      dataIndex: 'levelId',
      width: 126,
      render: (_, row) => (
        <AdminEntityCell
          title={row.levelName ?? (row.levelId ? `ID ${row.levelId}` : '未设置')}
          description={memberTagsText(row)}
        />
      ),
      search: false,
    },
    { title: '积分', dataIndex: 'points', search: false, align: 'right', width: 82 },
    { title: '经验', dataIndex: 'experience', search: false, align: 'right', width: 82 },
    {
      title: '状态',
      dataIndex: 'status',
      width: 86,
      order: 2,
      valueType: 'select',
      valueEnum: { 0: '停用', 1: '启用' },
      render: (_, row) => (
        <AdminStateTag tone={row.status === 1 ? 'success' : 'default'}>
          {row.status === 1 ? '启用' : '停用'}
        </AdminStateTag>
      ),
    },
    { title: '最近登录', dataIndex: 'loginDate', search: false, width: 150 },
    { title: '真实姓名', dataIndex: 'name', search: false },
    {
      title: '性别',
      dataIndex: 'sex',
      valueType: 'select',
      valueEnum: memberSexLabels,
      renderText: (_, row) => memberSexLabels[row.sex ?? 0] ?? '未记录',
    },
    { title: '邮箱', dataIndex: 'email' },
    {
      title: '分组',
      dataIndex: 'groupId',
      renderText: (_, row) => row.groupName ?? (row.groupId ? `ID ${row.groupId}` : '未设置'),
      valueType: 'select',
      fieldProps: {
        options: (groups.data ?? []).map((v) => ({ label: v.name, value: v.id })),
        disabled: !can('member:group:query'),
      },
    },
    {
      title: '会员标签',
      dataIndex: 'tagNames',
      search: false,
      renderText: (_, row) => memberTagsText(row),
    },
    { title: '注册时间', dataIndex: 'createTime', search: false },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      width: 164,
      render: (_, row) => (
        <Space wrap>
          {can('member:user:update') && (
            <Button
              type="link"
              onClick={() => navigate('/member/user/edit?' + new URLSearchParams({ id: row.id }))}
            >
              {LIST_ACTION.edit}
            </Button>
          )}
          {walletPath && can('trade:wallet:list') && (
            <Button
              type="link"
              onClick={() => {
                const to = businessDetailPath('wallet', row.id, menus, can);
                if (to) navigate(to, { state: { businessOrigin: location.pathname } });
                else navigate(walletPath + '?' + new URLSearchParams({ memberId: row.id }));
              }}
            >
              会员钱包
            </Button>
          )}
          {(['points', 'level', 'group', 'tags'] as ActionKind[])
            .filter((k) => can(permissions[k]))
            .map((k) => (
              <Button key={k} type="link" onClick={() => open(k, row)}>
                {labels[k]}
              </Button>
            ))}
        </Space>
      ),
    },
  ];
  if (!can('member:user:query')) return <Result status="403" title="没有会员查询权限" />;
  return (
    <AdminListPage title="会员管理">
      <MemberStatisticsDrawer
        open={statisticsOpen}
        onClose={() => setStatisticsOpen(false)}
        provinces={areas.data}
        areasLoading={areas.isPending}
        onRetryAreas={() => areas.refetch()}
      />
      <AdminProTable<MemberProfile>
        fitContent
        knownTotal={users.isSuccess && !users.isFetching ? users.data?.total : undefined}
        rememberContext="main"
        rowKey="id"
        rowSelection={
          bulkGroup || bulkTags
            ? {
                selectedRowKeys: selectedRows.map((v) => v.id),
                preserveSelectedRowKeys: false,
                onChange: (_keys, rows) =>
                  setSelected(rows.map((row) => selected.find((v) => v.id === row.id) ?? row)),
                getCheckboxProps: () => ({ disabled: users.isFetching }),
              }
            : false
        }
        tableAlertOptionRender={() => (
          <Space wrap>
            {bulkGroup && (
              <Button
                size="small"
                disabled={!selectionReady || !groups.isSuccess || groups.isFetching}
                onClick={() => {
                  setUncertain(false);
                  setBulk({ kind: 'group', members: selectedRows });
                }}
              >
                批量迁组
              </Button>
            )}
            {bulkTags && (
              <Button
                size="small"
                disabled={!selectionReady || !tags.isSuccess || tags.isFetching}
                onClick={() => {
                  setUncertain(false);
                  setBulk({ kind: 'tags', members: selectedRows });
                }}
              >
                批量追加标签
              </Button>
            )}
            {selectedRows.length > 20 && <span>每次最多选择20人</span>}
            <Button type="link" size="small" onClick={() => setSelected([])}>
              取消选择
            </Button>
          </Space>
        )}
        columns={columns}
        dataSource={users.isError ? [] : (users.data?.records ?? [])}
        loading={users.isFetching}
        loadError={
          users.isError
            ? {
                title: '会员读取失败',
                description: String(users.error),
                retry: () => users.refetch(),
              }
            : undefined
        }
        workspaceColumns={{
          defaultHidden: ['name', 'sex', 'email', 'groupId', 'tagNames', 'createTime'],
        }}
        search={{ span: { xs: 24, sm: 12, md: 12, lg: 8, xl: 6, xxl: 6 } }}
        toolBarRender={() => [
          <Button key="statistics" onClick={() => setStatisticsOpen(true)}>
            会员统计
          </Button>,
        ]}
        dateFormatter="string"
        onSubmit={(v) =>
          resetQuery({
            ...query,
            pageNum: 1,
            memberId: typeof v.id === 'string' ? v.id.trim() || undefined : undefined,
            sex: v.sex == null || v.sex === '' ? undefined : Number(v.sex),
            status: v.status == null || v.status === '' ? undefined : Number(v.status),
            mobile: typeof v.mobile === 'string' ? v.mobile : undefined,
            email: typeof v.email === 'string' ? v.email : undefined,
            nickname: typeof v.nickname === 'string' ? v.nickname : undefined,
            levelId: typeof v.levelId === 'string' ? v.levelId : undefined,
            groupId: typeof v.groupId === 'string' ? v.groupId : undefined,
            tagIds: Array.isArray(v.tagIds) ? v.tagIds : undefined,
            createStartTime: Array.isArray(v.createRange) ? v.createRange[0] : undefined,
            createEndTime: Array.isArray(v.createRange) ? v.createRange[1] : undefined,
            loginStartTime: Array.isArray(v.loginRange) ? v.loginRange[0] : undefined,
            loginEndTime: Array.isArray(v.loginRange) ? v.loginRange[1] : undefined,
          })
        }
        onReset={() => resetQuery({ pageNum: 1, pageSize: 20 })}
        pagination={{
          current: query.pageNum,
          pageSize: query.pageSize,
          total: users.isError ? 0 : (users.data?.total ?? 0),
          onChange: (pageNum, pageSize) => resetQuery({ ...query, pageNum, pageSize }),
        }}
      />
      {bulk && bulkAllowed && (
        <AdminModalForm<{ group?: string; tags?: string[] }>
          title={bulk.kind === 'group' ? '批量迁组' : '批量追加标签'}
          description={
            bulk.kind === 'group'
              ? '每位会员仅属于一个分组；原分组已变化时整批不写入。'
              : '只追加新标签，不替换已有标签。'
          }
          open
          onOpenChange={(open) => {
            if (!open) {
              setBulk(undefined);
              if (uncertain) setSelected([]);
            }
          }}
          modalProps={{ maskClosable: false, destroyOnHidden: true }}
          submitter={{
            searchConfig: { submitText: '确认应用' },
            submitButtonProps: {
              disabled: uncertain || !bulkOptions.isSuccess || bulkOptions.isFetching,
            },
          }}
          onFinish={async (values) => {
            if (uncertain || !bulkAllowed || !bulkOptions.isSuccess || bulkOptions.isFetching)
              return false;
            try {
              if (bulk.kind === 'group') {
                if (!values.group) return false;
                await api.moveMemberGroup(bulk.members, values.group);
              } else {
                if (!values.tags?.length) return false;
                await api.appendMemberTags(
                  bulk.members.map((v) => v.id),
                  values.tags,
                );
              }
            } catch (e) {
              setUncertain(true);
              message.error(String(e));
              await users.refetch();
              return false;
            }
            message.success('已应用至选中会员');
            setBulk(undefined);
            setSelected([]);
            await cache.invalidateQueries({ queryKey: memberKeys.all });
            return true;
          }}
        >
          <Alert
            type="info"
            title={`仅更新本页选中的 ${bulk.members.length} 位会员`}
            description={bulk.members.map((v) => `${v.nickname || '会员'}（${v.id}）`).join('、')}
          />
          {uncertain && (
            <Alert
              type="warning"
              title="结果未确认或数据已变化，请关闭后核对最新会员资料；不会自动重试。"
            />
          )}
          <ProFormSelect
            name={bulk.kind === 'group' ? 'group' : 'tags'}
            label={bulk.kind === 'group' ? '目标分组' : '追加标签（最多10个）'}
            options={(bulkOptions.data ?? [])
              .filter((v) => bulk.kind === 'tags' || v.status === 1)
              .map((v) => ({ value: v.id, label: v.name }))}
            fieldProps={{
              mode: bulk.kind === 'tags' ? 'multiple' : undefined,
              maxCount: bulk.kind === 'tags' ? 10 : undefined,
              disabled: uncertain,
            }}
            rules={[{ required: true }]}
          />
        </AdminModalForm>
      )}
      {action && (
        <AdminModalForm<Values>
          key={
            action.requestNo + (action.kind === 'tags' && selectedTags.isSuccess ? 'loaded' : '')
          }
          title={labels[action.kind]}
          open
          onOpenChange={(value) => {
            if (!value && !mutation.isPending) {
              setAction(undefined);
              setFrozen(undefined);
            }
          }}
          initialValues={{
            ...action.row,
            levelId: action.row?.levelId ?? undefined,
            groupId: action.row?.groupId ?? undefined,
            tagIds: selectedTags.data ?? [],
            expectedTagIds: selectedTags.data,
          }}
          modalProps={{ destroyOnHidden: true, maskClosable: false, closable: !mutation.isPending }}
          submitter={{
            submitButtonProps: {
              loading: mutation.isPending,
              disabled:
                (needsLookup && (!lookupAllowed || lookup.isPending || lookup.isError)) ||
                (action.kind === 'tags' && (!selectedTags.isSuccess || selectedTags.isFetching)),
            },
            resetButtonProps: { disabled: mutation.isPending },
          }}
          onFinish={async (values) => {
            if (mutation.isPending || !can(permissions[action.kind])) return false;
            if (needsLookup && (!lookupAllowed || !lookup.isSuccess)) {
              message.error('选项读取未完成或无权限，不能保存');
              return false;
            }
            if (action.kind === 'tags' && (!selectedTags.isSuccess || selectedTags.isFetching)) {
              message.error('原有标签尚未读取，不能保存');
              return false;
            }
            const v = frozen ?? values;
            if (['points', 'level'].includes(action.kind)) setFrozen({ ...v });
            try {
              await mutation.mutateAsync({ operation: action, v });
              message.success('已保存');
              setAction(undefined);
              setFrozen(undefined);
              try {
                await cache.invalidateQueries({ queryKey: memberKeys.all }, { throwOnError: true });
              } catch {
                message.warning('保存成功，但列表刷新失败，请手动刷新');
              }
              return true;
            } catch (error) {
              message.error(String(error));
              return false;
            }
          }}
        >
          {action.kind === 'tags' && <ProFormSelect hidden name="expectedTagIds" mode="multiple" />}
          {frozen && (
            <Alert
              type="warning"
              title="结果尚未确认，重试将使用原始内容。请保持此窗口；关闭前先核验流水。"
            />
          )}
          {needsLookup && (!lookupAllowed || lookup.isError) && (
            <Alert
              type="error"
              title={
                lookupAllowed ? '选项读取失败，请关闭后重试' : '需要对应等级、分组或标签查询权限'
              }
            />
          )}
          {action.kind === 'tags' && selectedTags.isError && (
            <Alert type="error" title="原有标签读取失败，禁止覆盖" />
          )}
          {['points'].includes(action.kind) && (
            <ProFormDigit
              name="delta"
              label="本次变更量（负数扣减）"
              min={-Number.MAX_SAFE_INTEGER}
              max={Number.MAX_SAFE_INTEGER}
              fieldProps={{ precision: 0, disabled: !!frozen }}
              rules={[{ required: true }]}
            />
          )}
          {['points', 'level'].includes(action.kind) && (
            <ProFormText
              name="reason"
              label="调整原因"
              disabled={!!frozen}
              rules={[{ required: true }, { max: 500 }]}
            />
          )}
          {needsLookup && (
            <ProFormSelect
              name={
                action.kind === 'level' ? 'levelId' : action.kind === 'group' ? 'groupId' : 'tagIds'
              }
              label={
                action.kind === 'level'
                  ? '目标等级（清空重置经验为0）'
                  : action.kind === 'group'
                    ? '分组（可清空）'
                    : '标签（空集合清空）'
              }
              options={(lookup.data ?? [])
                .filter((v) => v.status === undefined || v.status === 1)
                .map((v) => ({ label: v.name, value: v.id }))}
              fieldProps={{
                mode: action.kind === 'tags' ? 'multiple' : undefined,
                allowClear: true,
                disabled: !!frozen || lookup.isPending,
              }}
            />
          )}
        </AdminModalForm>
      )}
    </AdminListPage>
  );
}
