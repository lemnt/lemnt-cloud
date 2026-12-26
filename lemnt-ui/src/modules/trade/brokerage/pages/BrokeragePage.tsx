import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { AdminDetailStack } from '@/shared/components/AdminDetailTabs';
import { formatWorkspaceCell } from '@/shared/components/adminTablePresentation';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useState } from 'react';
import { type ProColumns } from '@ant-design/pro-components';
import {
  Alert,
  App,
  Button,
  Checkbox,
  Drawer,
  Input,
  Modal,
  Popconfirm,
  Result,
  Space,
  Tabs,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/brokerageApi';
import type { BrokerageRecord, BrokerageUser, BrokerageWithdraw } from '../api/brokerageApi';
import { BrokerageConfigPanel } from '../components/BrokerageConfigPanel';
import { BrokerageMemberHistory } from '../components/BrokerageMemberHistory';

const BIZ = { 1: '推广佣金', 2: '提现扣减', 3: '提现驳回', 4: '退款扣回' };
const STATUS = { 0: '待结算', 1: '已结算', 2: '已取消' };
const WITHDRAW_STATUS = {
  0: '审核中',
  10: '审核通过（待完成）',
  11: '提现成功',
  20: '审核不通过',
  21: '提现失败',
};
const WITHDRAW_TYPE: Record<number, string> = {
  1: '钱包',
  2: '银行卡',
  3: '微信收款码',
  4: '支付宝收款码',
};
const DEFAULT_PAGE = { pageNum: 1, pageSize: 20 };
const BROKERAGE_HIDDEN_COLUMNS = {
  users: ['id', 'secondLevelCount', 'brokerageTime', 'bindUserTime'],
  records: [
    'bizId',
    'description',
    'sourceUserId',
    'sourceUserLevel',
    'frozenDays',
    'unfreezeTime',
  ],
  withdraws: ['userId', 'feePrice', 'userName', 'auditReason', 'auditTime'],
} as const;
const optionalText = (value: unknown) =>
  typeof value === 'string' ? value.trim() || undefined : undefined;

export function eligibilityFilter(value: unknown): boolean | undefined {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return undefined;
}
export function enumFilter(value: unknown, values: Record<number, string>): number | undefined {
  if (value == null || value === '' || typeof value === 'boolean') return undefined;
  const number =
    typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isInteger(number) && Object.hasOwn(values, number) ? number : undefined;
}
function netPrice(row: BrokerageWithdraw) {
  const value = BigInt(row.price.replace('.', '')) - BigInt(row.feePrice.replace('.', ''));
  return value < 0n ? '金额待核验' : `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

interface AuditDraft {
  row: BrokerageWithdraw;
  approved: boolean;
  reason: string;
  offlineConfirmed: boolean;
}
export function auditDraftError(draft: AuditDraft): string | undefined {
  const reason = draft.reason.trim();
  if (reason.length > 255) return '审核说明不能超过255字';
  if (!draft.approved) return reason ? undefined : '请填写驳回原因';
  if (draft.row.type === 1) return undefined;
  if (![2, 3, 4].includes(draft.row.type)) return '该提现方式未接入，不能登记打款完成';
  if (!draft.offlineConfirmed || !reason) return '请核实线下实际打款，并填写可核验的交易备注';
  return undefined;
}

function WithdrawDetails({ value }: { value: BrokerageWithdraw }) {
  return (
    <AdminDetailStack>
      <AdminDetailSection
        compact
        title="提现概况"
        items={[
          { key: 'id', label: '提现单号', children: value.id },
          { key: 'member', label: '会员编号', children: value.userId },
          {
            key: 'amount',
            label: '申请金额（元）',
            children: formatWorkspaceCell('申请金额（元）', value.price) ?? value.price,
          },
          {
            key: 'fee',
            label: '手续费（元）',
            children: formatWorkspaceCell('手续费（元）', value.feePrice) ?? value.feePrice,
          },
          {
            key: 'net',
            label: '应到账金额（元）',
            children: formatWorkspaceCell('应到账金额（元）', netPrice(value)) ?? netPrice(value),
          },
          {
            key: 'total',
            label: '申请时总佣金（元）',
            children:
              formatWorkspaceCell('申请时总佣金（元）', value.totalPrice) ?? value.totalPrice,
          },
          {
            key: 'status',
            label: '状态',
            children:
              WITHDRAW_STATUS[value.status as keyof typeof WITHDRAW_STATUS] ?? String(value.status),
          },
          {
            key: 'created',
            label: '申请时间',
            children: formatWorkspaceCell('申请时间', value.createTime) ?? value.createTime,
          },
        ]}
      />
      <AdminDetailSection
        compact
        title="收款信息"
        items={[
          {
            key: 'type',
            label: '提现方式',
            children: WITHDRAW_TYPE[value.type] ?? `未知（${value.type}）`,
          },
          { key: 'name', label: '收款人', children: value.userName },
          { key: 'account', label: '收款账号', children: value.userAccount, span: 'filled' },
          { key: 'bank', label: '开户银行', children: value.bankName },
          { key: 'address', label: '开户地址', children: value.bankAddress, span: 'filled' },
          {
            key: 'qr',
            label: '收款码地址',
            children:
              value.qrCodeUrl && /^https:\/\/[^\s]+$/i.test(value.qrCodeUrl) ? (
                <a href={value.qrCodeUrl} target="_blank" rel="noopener noreferrer">
                  查看收款码
                </a>
              ) : value.qrCodeUrl ? (
                '地址非安全 HTTPS，请核验'
              ) : null,
          },
        ]}
      />
      <AdminDetailSection
        compact
        title="审核信息"
        items={[
          {
            key: 'auditTime',
            label: '审核时间',
            children: formatWorkspaceCell('审核时间', value.auditTime) ?? value.auditTime,
          },
          { key: 'reason', label: '审核说明', children: value.auditReason, span: 'filled' },
        ]}
      />
    </AdminDetailStack>
  );
}

/** 后台分销用户、实际佣金流水、提现审核及已存在的分销配置。 */
export function BrokeragePage() {
  const { can } = usePermission();
  const { message } = App.useApp();
  const cache = useQueryClient();
  const allowed = can('trade:brokerage:list');
  const [tab, setTab] = useAdminListState('tab', 'users');
  const [userPage, setUserPage] = useAdminListState('userPage', DEFAULT_PAGE);
  const [userFilter, setUserFilter] = useAdminListState<{
    userId?: string;
    bindUserId?: string;
    brokerageEnabled?: boolean;
  }>('userFilter', {});
  const [recordPage, setRecordPage] = useAdminListState('recordPage', DEFAULT_PAGE);
  const [recordFilter, setRecordFilter] = useAdminListState<{
    userId?: string;
    bizType?: number;
    status?: number;
  }>('recordFilter', {});
  const [withdrawPage, setWithdrawPage] = useAdminListState('withdrawPage', DEFAULT_PAGE);
  const [withdrawFilter, setWithdrawFilter] = useAdminListState<{
    userId?: string;
    status?: number;
  }>('withdrawFilter', {});
  const [bind, setBind] = useState<{ userId: string; value: string }>();
  const [audit, setAudit] = useState<AuditDraft>();
  const [userDetail, setUserDetail] = useState<string>();
  const [withdrawDetail, setWithdrawDetail] = useState<BrokerageWithdraw>();
  const [recordDetail, setRecordDetail] = useState<BrokerageRecord>();

  const users = useQuery({
    queryKey: ['brokerage', 'users', userFilter, userPage],
    queryFn: async () => {
      const value = await api.getUsers({ ...userFilter, ...userPage });
      if (userFilter.userId && value.records.some((row) => row.id !== userFilter.userId))
        throw Error('会员编号筛选未生效，请确认后台服务版本');
      return value;
    },
    enabled: allowed && tab === 'users',
  });
  const records = useQuery({
    queryKey: ['brokerage', 'records', recordFilter, recordPage],
    queryFn: () => api.getRecords({ ...recordFilter, ...recordPage }),
    enabled: allowed && tab === 'records',
  });
  const withdrawals = useQuery({
    queryKey: ['brokerage', 'withdraws', withdrawFilter, withdrawPage],
    queryFn: () => api.getWithdraws({ ...withdrawFilter, ...withdrawPage }),
    enabled: allowed && tab === 'withdraws',
  });
  const enabled = useMutation({
    mutationFn: ({ id, value }: { id: string; value: boolean }) => {
      if (!can('trade:brokerage:update')) throw Error('没有分销修改权限');
      return api.setEnabled(id, value);
    },
  });
  const bindMutation = useMutation({
    mutationFn: (draft: { userId: string; value: string }) => {
      if (!can('trade:brokerage:update')) throw Error('没有分销修改权限');
      return api.updateBind(draft.userId, draft.value);
    },
  });
  const auditMutation = useMutation({
    mutationFn: (draft: AuditDraft) => {
      if (!can('trade:brokerage:audit')) throw Error('没有提现审核权限');
      const error = auditDraftError(draft);
      if (error) throw Error(error);
      return api.auditWithdraw(draft.row.id, draft.approved, draft.reason);
    },
  });
  const unfreeze = useMutation({
    mutationFn: () => {
      if (!can('trade:brokerage:update')) throw Error('没有佣金解冻权限');
      return api.unfreeze();
    },
  });
  async function refreshAll() {
    try {
      await cache.invalidateQueries({ queryKey: ['brokerage'] }, { throwOnError: true });
    } catch {
      message.warning('操作已确认，刷新失败，请手动重试');
    }
  }
  function openAudit(row: BrokerageWithdraw, approved: boolean) {
    setAudit({
      row,
      approved,
      reason: row.status === 10 ? (row.auditReason ?? '') : '',
      offlineConfirmed: false,
    });
  }
  if (!allowed) return <Result status="403" title="没有分销管理权限" />;

  const userColumns: ProColumns<BrokerageUser>[] = [
    {
      title: '上级推广员编号',
      dataIndex: 'bindUserId',
      hideInTable: true,
      fieldProps: { maxLength: 19 },
    },
    {
      title: '推广员',
      dataIndex: 'nickname',
      width: 208,
      search: false,
      render: (_, row) => (
        <AdminEntityCell
          title={row.nickname || row.id}
          description={`会员编号：${row.id}`}
          image={row.avatar && /^https:\/\//i.test(row.avatar) ? row.avatar : null}
          compact
          avatar
          onDetail={() => setUserDetail(row.id)}
        />
      ),
    },
    {
      title: '上级推广员',
      dataIndex: 'bindNickname',
      width: 150,
      search: false,
      render: (_, row) => (
        <AdminEntityCell
          title={row.bindNickname || row.bindUserId || '未绑定'}
          description={row.bindUserId ? `编号：${row.bindUserId}` : undefined}
        />
      ),
    },
    {
      title: '可用佣金（元）',
      dataIndex: 'brokeragePrice',
      search: false,
      align: 'right',
      width: 132,
      ellipsis: true,
    },
    {
      title: '冻结佣金（元）',
      dataIndex: 'frozenPrice',
      search: false,
      align: 'right',
      width: 132,
      ellipsis: true,
    },
    {
      title: '推广人数',
      dataIndex: 'firstLevelCount',
      search: false,
      width: 106,
      render: (_, row) => (
        <Space size={0} direction="vertical">
          <span>一级：{row.firstLevelCount}</span>
          <span>二级：{row.secondLevelCount}</span>
        </Space>
      ),
    },
    { title: '二级推广人数', dataIndex: 'secondLevelCount', search: false, width: 106 },
    {
      title: '分销状态',
      dataIndex: 'brokerageEnabled',
      width: 100,
      valueType: 'select',
      valueEnum: { true: '已开通', false: '未开通' },
      render: (_, row) => (
        <AdminStateTag tone={row.brokerageEnabled ? 'success' : 'default'}>
          {row.brokerageEnabled ? '已开通' : '未开通'}
        </AdminStateTag>
      ),
    },
    { title: '会员编号', dataIndex: 'id', fieldProps: { maxLength: 19 }, width: 162 },
    { title: '开通时间', dataIndex: 'brokerageTime', search: false, width: 158 },
    { title: '绑定时间', dataIndex: 'bindUserTime', search: false, width: 158 },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      width: 160,
      render: (_, row) => [
        can('trade:brokerage:update') && (
          <Popconfirm
            key="enable"
            title={row.brokerageEnabled ? '确认取消分销资格？' : '确认开通分销资格？'}
            onConfirm={async () => {
              if (enabled.isPending) return;
              try {
                await enabled.mutateAsync({ id: row.id, value: !row.brokerageEnabled });
                message.success('已更新');
                await refreshAll();
              } catch (error) {
                message.error(String(error));
              }
            }}
          >
            <Button type="link" disabled={enabled.isPending}>
              {row.brokerageEnabled ? '取消资格' : '开通资格'}
            </Button>
          </Popconfirm>
        ),
        can('trade:brokerage:update') && (
          <Button
            key="bind"
            type="link"
            onClick={() => setBind({ userId: row.id, value: row.bindUserId || '' })}
          >
            {LIST_ACTION.changeReferrer}
          </Button>
        ),
      ],
    },
  ];
  const recordColumns: ProColumns<BrokerageRecord>[] = [
    {
      title: '标题',
      dataIndex: 'title',
      width: 186,
      search: false,
      render: (_, row) => (
        <AdminEntityCell
          title={row.title || '—'}
          description={`业务编号：${row.bizId}`}
          onDetail={() => setRecordDetail(row)}
        />
      ),
    },
    { title: '会员编号', dataIndex: 'userId', fieldProps: { maxLength: 19 }, width: 150 },
    { title: '业务', dataIndex: 'bizType', valueType: 'select', valueEnum: BIZ, width: 102 },
    { title: '业务编号', dataIndex: 'bizId', search: false, width: 164 },
    { title: '说明', dataIndex: 'description', search: false, width: 220, ellipsis: true },
    { title: '来源会员', dataIndex: 'sourceUserId', search: false, width: 164 },
    { title: '来源层级', dataIndex: 'sourceUserLevel', search: false, width: 92 },
    {
      title: '佣金（元）',
      dataIndex: 'price',
      search: false,
      align: 'right',
      width: 132,
      ellipsis: true,
    },
    {
      title: '当前总佣金（元）',
      dataIndex: 'totalPrice',
      search: false,
      align: 'right',
      width: 146,
      ellipsis: true,
    },
    {
      title: '状态',
      dataIndex: 'status',
      valueType: 'select',
      valueEnum: STATUS,
      width: 98,
      render: (_, row) => (
        <AdminStateTag
          tone={row.status === 0 ? 'warning' : row.status === 1 ? 'success' : 'default'}
        >
          {STATUS[row.status as keyof typeof STATUS] ?? `未知（${row.status}）`}
        </AdminStateTag>
      ),
    },
    { title: '冻结天数', dataIndex: 'frozenDays', search: false, width: 90 },
    { title: '解冻时间', dataIndex: 'unfreezeTime', search: false, width: 158 },
    { title: '创建时间', dataIndex: 'createTime', search: false, width: 158 },
  ];
  const withdrawColumns: ProColumns<BrokerageWithdraw>[] = [
    {
      title: '提现单号',
      dataIndex: 'id',
      width: 184,
      search: false,
      render: (_, row) => (
        <AdminEntityCell
          title={row.id}
          description={`会员编号：${row.userId}`}
          onDetail={() => setWithdrawDetail(row)}
        />
      ),
    },
    { title: '会员编号', dataIndex: 'userId', fieldProps: { maxLength: 19 }, width: 162 },
    {
      title: '申请金额（元）',
      dataIndex: 'price',
      search: false,
      align: 'right',
      width: 128,
      ellipsis: true,
    },
    {
      title: '手续费（元）',
      dataIndex: 'feePrice',
      search: false,
      align: 'right',
      width: 128,
      ellipsis: true,
    },
    {
      title: '应到账（元）',
      key: 'netPrice',
      search: false,
      align: 'right',
      width: 128,
      ellipsis: true,
      render: (_, row) => {
        const net = netPrice(row);
        return formatWorkspaceCell('应到账（元）', net) ?? net;
      },
    },
    {
      title: '方式',
      dataIndex: 'type',
      valueType: 'select',
      valueEnum: WITHDRAW_TYPE,
      width: 108,
      search: false,
    },
    { title: '收款人', dataIndex: 'userName', search: false, width: 112, ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      valueType: 'select',
      valueEnum: WITHDRAW_STATUS,
      width: 160,
      render: (_, row) => (
        <AdminStateTag
          tone={
            row.status === 0 || row.status === 10
              ? 'warning'
              : row.status === 11
                ? 'success'
                : row.status === 20 || row.status === 21
                  ? 'error'
                  : 'default'
          }
        >
          {WITHDRAW_STATUS[row.status as keyof typeof WITHDRAW_STATUS] ?? `未知（${row.status}）`}
        </AdminStateTag>
      ),
    },
    { title: '审核说明', dataIndex: 'auditReason', search: false, width: 220, ellipsis: true },
    { title: '申请时间', dataIndex: 'createTime', search: false, width: 158 },
    { title: '审核时间', dataIndex: 'auditTime', search: false, width: 158 },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      width: 170,
      render: (_, row) => [
        row.status === 0 && can('trade:brokerage:audit') && [1, 2, 3, 4].includes(row.type) && (
          <Button key="pass" type="link" onClick={() => openAudit(row, true)}>
            {row.type === 1 ? '审核入账' : '确认线下打款'}
          </Button>
        ),
        row.status === 10 && row.type === 1 && can('trade:brokerage:audit') && (
          <Button key="retry" type="link" onClick={() => openAudit(row, true)}>
            重试入账
          </Button>
        ),
        row.status === 0 && can('trade:brokerage:audit') && (
          <Button key="reject" type="link" danger onClick={() => openAudit(row, false)}>
            {LIST_ACTION.reject}
          </Button>
        ),
      ],
    },
  ];
  const configAllowed = can('trade:config:query');
  return (
    <AdminListPage
      title="分销管理"
      extra={
        can('trade:brokerage:update') && (
          <Popconfirm
            title="确认处理到期佣金？"
            description="只处理待结算且已到期的记录，本次最多100条。"
            onConfirm={async () => {
              if (unfreeze.isPending) return;
              try {
                const count = await unfreeze.mutateAsync();
                message.success(`已解冻 ${count} 条`);
                await refreshAll();
              } catch (error) {
                message.error(String(error));
              }
            }}
          >
            <Button loading={unfreeze.isPending}>解冻到期佣金</Button>
          </Popconfirm>
        )
      }
    >
      <Tabs
        className="admin-section-tabs"
        activeKey={tab}
        onChange={setTab}
        items={[
          {
            key: 'users',
            label: '分销员管理',
            children: (
              <>
                <AdminProTable<BrokerageUser>
                  knownTotal={users.isSuccess && !users.isFetching ? users.data?.total : undefined}
                  rememberContext="main"
                  rowKey="id"
                  options={{ reload: false }}
                  columns={userColumns}
                  loadError={
                    users.isError
                      ? { description: String(users.error), retry: () => users.refetch() }
                      : undefined
                  }
                  dataSource={users.isError ? [] : (users.data?.records ?? [])}
                  loading={users.isFetching}
                  workspaceColumns={{ defaultHidden: BROKERAGE_HIDDEN_COLUMNS.users }}
                  onSubmit={(value) => {
                    setUserFilter({
                      userId: optionalText(value.id),
                      bindUserId: optionalText(value.bindUserId),
                      brokerageEnabled: eligibilityFilter(value.brokerageEnabled),
                    });
                    setUserPage((p) => ({ ...p, pageNum: 1 }));
                  }}
                  onReset={() => {
                    setUserFilter({});
                    setUserPage((p) => ({ ...p, pageNum: 1 }));
                  }}
                  pagination={{
                    current: userPage.pageNum,
                    pageSize: userPage.pageSize,
                    total: users.isError ? 0 : (users.data?.total ?? 0),
                    onChange: (pageNum, pageSize) => setUserPage({ pageNum, pageSize }),
                  }}
                />
              </>
            ),
          },
          {
            key: 'records',
            label: '佣金记录',
            children: (
              <>
                <AdminProTable<BrokerageRecord>
                  knownTotal={
                    records.isSuccess && !records.isFetching ? records.data?.total : undefined
                  }
                  rememberContext="list-2"
                  rowKey="id"
                  options={{ reload: false }}
                  columns={recordColumns}
                  loadError={
                    records.isError
                      ? { description: String(records.error), retry: () => records.refetch() }
                      : undefined
                  }
                  dataSource={records.isError ? [] : (records.data?.records ?? [])}
                  loading={records.isFetching}
                  workspaceColumns={{ defaultHidden: BROKERAGE_HIDDEN_COLUMNS.records }}
                  onSubmit={(value) => {
                    setRecordFilter({
                      userId: optionalText(value.userId),
                      bizType: enumFilter(value.bizType, BIZ),
                      status: enumFilter(value.status, STATUS),
                    });
                    setRecordPage((p) => ({ ...p, pageNum: 1 }));
                  }}
                  onReset={() => {
                    setRecordFilter({});
                    setRecordPage((p) => ({ ...p, pageNum: 1 }));
                  }}
                  pagination={{
                    current: recordPage.pageNum,
                    pageSize: recordPage.pageSize,
                    total: records.isError ? 0 : (records.data?.total ?? 0),
                    onChange: (pageNum, pageSize) => setRecordPage({ pageNum, pageSize }),
                  }}
                />
              </>
            ),
          },
          {
            key: 'withdraws',
            label: '提现记录与审核',
            children: (
              <>
                <Alert
                  type="info"
                  title="钱包审核通过调用钱包入账；银行卡、微信/支付宝收款码须先线下核实打款，不会自动代付。待完成的非钱包提现需人工核验。"
                />
                <AdminProTable<BrokerageWithdraw>
                  knownTotal={
                    withdrawals.isSuccess && !withdrawals.isFetching
                      ? withdrawals.data?.total
                      : undefined
                  }
                  rememberContext="list-3"
                  rowKey="id"
                  options={{ reload: false }}
                  columns={withdrawColumns}
                  loadError={
                    withdrawals.isError
                      ? {
                          description: String(withdrawals.error),
                          retry: () => withdrawals.refetch(),
                        }
                      : undefined
                  }
                  dataSource={withdrawals.isError ? [] : (withdrawals.data?.records ?? [])}
                  loading={withdrawals.isFetching}
                  workspaceColumns={{ defaultHidden: BROKERAGE_HIDDEN_COLUMNS.withdraws }}
                  onSubmit={(value) => {
                    setWithdrawFilter({
                      userId: optionalText(value.userId),
                      status: enumFilter(value.status, WITHDRAW_STATUS),
                    });
                    setWithdrawPage((p) => ({ ...p, pageNum: 1 }));
                  }}
                  onReset={() => {
                    setWithdrawFilter({});
                    setWithdrawPage((p) => ({ ...p, pageNum: 1 }));
                  }}
                  pagination={{
                    current: withdrawPage.pageNum,
                    pageSize: withdrawPage.pageSize,
                    total: withdrawals.isError ? 0 : (withdrawals.data?.total ?? 0),
                    onChange: (pageNum, pageSize) => setWithdrawPage({ pageNum, pageSize }),
                  }}
                />
              </>
            ),
          },
          ...(configAllowed
            ? [{ key: 'config', label: '分销配置', children: <BrokerageConfigPanel /> }]
            : []),
        ]}
      />
      <Drawer
        title="推广明细"
        open={!!userDetail}
        width="min(1000px, 100vw)"
        destroyOnHidden
        onClose={() => setUserDetail(undefined)}
      >
        {userDetail && <BrokerageMemberHistory key={userDetail} memberId={userDetail} />}
      </Drawer>
      <Drawer
        title="佣金记录详情"
        open={!!recordDetail}
        width="min(760px, 100vw)"
        destroyOnHidden
        onClose={() => setRecordDetail(undefined)}
      >
        {recordDetail && (
          <AdminDetailStack>
            <AdminDetailSection
              compact
              title="佣金概况"
              items={[
                { key: 'title', label: '标题', children: recordDetail.title, span: 'filled' },
                { key: 'id', label: '记录编号', children: recordDetail.id },
                { key: 'userId', label: '会员编号', children: recordDetail.userId },
                {
                  key: 'price',
                  label: '佣金（元）',
                  children:
                    formatWorkspaceCell('佣金（元）', recordDetail.price) ?? recordDetail.price,
                },
                {
                  key: 'total',
                  label: '当前总佣金（元）',
                  children:
                    formatWorkspaceCell('当前总佣金（元）', recordDetail.totalPrice) ??
                    recordDetail.totalPrice,
                },
                {
                  key: 'status',
                  label: '状态',
                  children:
                    STATUS[recordDetail.status as keyof typeof STATUS] ??
                    String(recordDetail.status),
                },
                {
                  key: 'created',
                  label: '创建时间',
                  children:
                    formatWorkspaceCell('创建时间', recordDetail.createTime) ??
                    recordDetail.createTime,
                },
                { key: 'frozenDays', label: '冻结天数', children: recordDetail.frozenDays },
                {
                  key: 'unfreezeTime',
                  label: '解冻时间',
                  children:
                    formatWorkspaceCell('解冻时间', recordDetail.unfreezeTime) ??
                    recordDetail.unfreezeTime,
                },
              ]}
            />
            <AdminDetailSection
              compact
              title="业务来源"
              items={[
                {
                  key: 'bizType',
                  label: '业务类型',
                  children:
                    BIZ[recordDetail.bizType as keyof typeof BIZ] ?? String(recordDetail.bizType),
                },
                { key: 'bizId', label: '业务编号', children: recordDetail.bizId, span: 'filled' },
                { key: 'sourceUser', label: '来源会员', children: recordDetail.sourceUserId },
                { key: 'sourceLevel', label: '来源层级', children: recordDetail.sourceUserLevel },
                {
                  key: 'description',
                  label: '说明',
                  children: recordDetail.description,
                  span: 'filled',
                },
              ]}
            />
          </AdminDetailStack>
        )}
      </Drawer>
      <Drawer
        title="提现单详情"
        open={!!withdrawDetail}
        width="min(760px, 100vw)"
        destroyOnHidden
        onClose={() => setWithdrawDetail(undefined)}
      >
        {withdrawDetail && <WithdrawDetails value={withdrawDetail} />}
      </Drawer>
      <Modal
        open={!!bind}
        title="修改推广员"
        maskClosable={false}
        closable={!bindMutation.isPending}
        confirmLoading={bindMutation.isPending}
        cancelButtonProps={{ disabled: bindMutation.isPending }}
        onCancel={() => {
          if (!bindMutation.isPending) setBind(undefined);
        }}
        onOk={async () => {
          if (!bind || bindMutation.isPending) return;
          try {
            await bindMutation.mutateAsync(bind);
            message.success('已保存');
            setBind(undefined);
            await refreshAll();
          } catch (error) {
            message.error(String(error));
          }
        }}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <div>会员 {bind?.userId}，留空表示清除推广员；不允许自绑或形成循环关系。</div>
          <Input
            aria-label="推广员会员编号"
            value={bind?.value ?? ''}
            maxLength={19}
            disabled={bindMutation.isPending}
            placeholder="推广员会员编号"
            onChange={(event) => bind && setBind({ ...bind, value: event.target.value })}
          />
        </Space>
      </Modal>
      <Modal
        open={!!audit}
        width="min(720px, calc(100vw - 32px))"
        title={
          audit?.approved
            ? audit.row.type === 1
              ? '审核并入账钱包'
              : '确认线下打款完成'
            : '驳回提现'
        }
        maskClosable={false}
        closable={!auditMutation.isPending}
        confirmLoading={auditMutation.isPending}
        cancelButtonProps={{ disabled: auditMutation.isPending }}
        okButtonProps={{ disabled: !!audit && !!auditDraftError(audit) }}
        okText={audit?.approved && audit.row.type !== 1 ? '已核实，登记完成' : '确认'}
        onCancel={() => {
          if (!auditMutation.isPending) setAudit(undefined);
        }}
        onOk={async () => {
          if (!audit || auditMutation.isPending) return;
          try {
            await auditMutation.mutateAsync(audit);
            message.success('已处理');
            setAudit(undefined);
            await refreshAll();
          } catch (error) {
            message.error(String(error));
            // 钱包入账超时可能已持久化为待完成，刷新而不是允许误驳回。
            await refreshAll();
          }
        }}
      >
        {audit && (
          <>
            <WithdrawDetails value={audit.row} />
            {audit.approved && audit.row.type !== 1 && (
              <>
                <Alert
                  type="warning"
                  title="此操作只登记已完成，不会实际付款。请先在外部核对打款金额、收款人及交易凭证。"
                />
                <Checkbox
                  checked={audit.offlineConfirmed}
                  disabled={auditMutation.isPending}
                  onChange={(event) =>
                    setAudit({ ...audit, offlineConfirmed: event.target.checked })
                  }
                >
                  已核实线下实际打款
                </Checkbox>
              </>
            )}
            {audit.approved && audit.row.type === 1 && audit.row.status === 10 && (
              <Alert type="info" title="使用原提现编号幂等重试钱包入账；不能改为驳回。" />
            )}
            <Input.TextArea
              aria-label="审核说明"
              rows={3}
              value={audit.reason}
              maxLength={255}
              disabled={auditMutation.isPending}
              placeholder={
                audit.approved && audit.row.type !== 1
                  ? '填写可核验的线下打款交易备注（必填）'
                  : audit.approved
                    ? '审核说明（可选）'
                    : '驳回原因（必填）'
              }
              onChange={(event) => setAudit({ ...audit, reason: event.target.value })}
            />
          </>
        )}
      </Modal>
    </AdminListPage>
  );
}
