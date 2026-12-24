import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useSession } from '@/stores/userStore';
import { homeShortcuts } from '@/modules/home/homeNavigation';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { getAreas, areaName } from '@/modules/system/area/api/areaApi';
import { useState } from 'react';
import {
  ProFormText,
  ProFormDigit,
  ProFormSelect,
  type ProColumns,
} from '@ant-design/pro-components';
import { Alert, App, Button, Drawer, Result, Space, Table } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { MemberProfileDetails } from '../components/MemberProfileDetails';
import { MemberRelatedData } from '../components/MemberRelatedData';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/memberApi';
import MemberStatisticsDrawer from './MemberStatisticsDrawer';
import { memberKeys, memberSexLabels } from '../types';
import type { MemberProfile, MemberUserPageQuery, MemberAddress } from '../types';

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
/** 只展示已读取的真实标签名，区分未知与已知无绑定。 */
function memberTagsText(profile: MemberProfile) {
  if (profile.tagNames?.length) return profile.tagNames.join('、');
  return profile.tagIds === undefined ? '未读取' : profile.tagIds.length ? '名称未记录' : '未设置';
}
export default function MemberUserPage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const menus = useSession((state) => state.menus);
  const walletPath = homeShortcuts(menus, ['trade/wallet/index'])[0]?.path;
  const [query, setQuery] = useAdminListState<MemberUserPageQuery>('query', {
    pageNum: 1,
    pageSize: 20,
  });
  const [detail, setDetail] = useState<string>();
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
    enabled: can('member:user:query'),
    staleTime: Infinity,
  });
  const profile = useQuery({
    queryKey: memberKeys.detail(detail),
    queryFn: () => api.getMember(detail!),
    enabled: !!detail && can('member:user:query'),
  });
  const addresses = useQuery({
    queryKey: [...memberKeys.detail(detail), 'addresses'],
    queryFn: () => api.getMemberAddresses(detail!),
    enabled: !!detail && can('member:address:query'),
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
          return api.assignMemberTags(id!, v.tagIds ?? []);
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
  const columns: ProColumns<MemberProfile>[] = [
    { title: '会员编号', dataIndex: 'id', hideInTable: true, fieldProps: { maxLength: 19 } },
    { title: '昵称', dataIndex: 'nickname', hideInTable: true },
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
      dataIndex: 'nickname',
      search: false,
      render: (_, row) => (
        <AdminEntityCell
          title={row.nickname || row.name || `会员 ${row.id}`}
          onDetail={can('member:user:query') ? () => setDetail(row.id) : undefined}
          description={`会员编号：${row.id}`}
          image={row.avatar ?? null}
          compact
        />
      ),
    },
    { title: '手机号', dataIndex: 'mobile' },
    {
      title: '等级',
      dataIndex: 'levelId',
      renderText: (_, row) => row.levelName ?? (row.levelId ? `ID ${row.levelId}` : '未设置'),
      valueType: 'select',
      fieldProps: {
        options: (levels.data ?? []).map((v) => ({ label: v.name, value: v.id })),
        disabled: !can('member:level:query'),
      },
    },
    { title: '积分', dataIndex: 'points', search: false, align: 'right' },
    { title: '经验', dataIndex: 'experience', search: false, align: 'right' },
    {
      title: '状态',
      dataIndex: 'status',
      valueType: 'select',
      valueEnum: { 0: '停用', 1: '启用' },
      render: (_, row) => (
        <AdminStateTag tone={row.status === 1 ? 'success' : 'default'}>
          {row.status === 1 ? '启用' : '停用'}
        </AdminStateTag>
      ),
    },
    { title: '最近登录', dataIndex: 'loginDate', search: false },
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
      width: 240,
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
              onClick={() => navigate(walletPath + '?' + new URLSearchParams({ memberId: row.id }))}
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
    <AdminListPage
      title="会员管理"
      extra={<Button onClick={() => setStatisticsOpen(true)}>会员统计</Button>}
    >
      <MemberStatisticsDrawer
        open={statisticsOpen}
        onClose={() => setStatisticsOpen(false)}
        provinces={areas.data}
        areasLoading={areas.isPending}
        onRetryAreas={() => areas.refetch()}
      />
      {users.isError && (
        <Alert
          type="error"
          title="会员读取失败"
          description={String(users.error)}
          action={<Button onClick={() => users.refetch()}>重试</Button>}
        />
      )}
      <AdminProTable<MemberProfile>
        knownTotal={users.isSuccess && !users.isFetching ? users.data?.total : undefined}
        rememberContext="main"
        rowKey="id"
        columns={columns}
        dataSource={users.isError ? [] : (users.data?.records ?? [])}
        loading={users.isFetching}
        scroll={{ x: 1400 }}
        dateFormatter="string"
        onSubmit={(v) =>
          setQuery({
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
        onReset={() => setQuery({ pageNum: 1, pageSize: 20 })}
        pagination={{
          current: query.pageNum,
          pageSize: query.pageSize,
          total: users.isError ? 0 : (users.data?.total ?? 0),
          onChange: (pageNum, pageSize) => setQuery({ ...query, pageNum, pageSize }),
        }}
      />
      <Drawer
        title="会员详情"
        open={!!detail}
        onClose={() => setDetail(undefined)}
        width="min(960px, 100vw)"
        destroyOnHidden
      >
        {profile.isFetching && <p>正在读取会员资料…</p>}
        {profile.isError && (
          <Alert
            type="error"
            title="详情读取失败"
            action={<Button onClick={() => profile.refetch()}>重试</Button>}
          />
        )}
        {profile.data && !profile.isError && (
          <MemberProfileDetails
            value={profile.data}
            tagsText={memberTagsText(profile.data)}
            areaText={
              profile.data.areaId == null
                ? '未记录'
                : areas.isPending
                  ? `地区加载中（${profile.data.areaId}）`
                  : areas.isError
                    ? `地区加载失败（${profile.data.areaId}）`
                    : (areaName(areas.data ?? [], profile.data.areaId) ??
                      `未识别地区（${profile.data.areaId}）`)
            }
          />
        )}
        {can('member:address:query') && (
          <AdminDetailSection compact title="地址簿">
            {addresses.isError && (
              <Alert
                type="error"
                title="地址读取失败"
                action={<Button onClick={() => addresses.refetch()}>重试</Button>}
              />
            )}
            <Table<MemberAddress>
              size="small"
              scroll={{ x: 'max-content' }}
              rowKey="id"
              loading={addresses.isFetching}
              dataSource={addresses.data ?? []}
              pagination={false}
              columns={[
                { title: '姓名', dataIndex: 'name' },
                { title: '手机号', dataIndex: 'mobile' },
                { title: '地区', render: (_, r) => r.areaName || `未识别地区（${r.areaId}）` },
                { title: '详细地址', dataIndex: 'detailAddress' },
                { title: '默认', render: (_, r) => (r.defaultStatus ? '是' : '否') },
              ]}
            />
          </AdminDetailSection>
        )}
        {detail && <MemberRelatedData key={detail} memberId={detail} />}
      </Drawer>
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
