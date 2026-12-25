import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { AdminDetailLink } from '@/shared/components/AdminDetailLink';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useState } from 'react';
import { type ProColumns } from '@ant-design/pro-components';
import {
  Alert,
  App,
  Avatar,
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
    <AdminDetailSection
      compact
      title="提现单详情"
      items={[
        { key: 'id', label: '提现单号', children: value.id },
        { key: 'member', label: '会员编号', children: value.userId },
        { key: 'amount', label: '申请金额（元）', children: value.price },
        { key: 'fee', label: '手续费（元）', children: value.feePrice },
        { key: 'net', label: '应到账金额（元）', children: netPrice(value) },
        { key: 'total', label: '申请时总佣金（元）', children: value.totalPrice },
        {
          key: 'type',
          label: '提现方式',
          children: WITHDRAW_TYPE[value.type] ?? `未知（${value.type}）`,
        },
        {
          key: 'status',
          label: '状态',
          children:
            WITHDRAW_STATUS[value.status as keyof typeof WITHDRAW_STATUS] ?? String(value.status),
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
        { key: 'created', label: '申请时间', children: value.createTime },
        { key: 'auditTime', label: '审核时间', children: value.auditTime },
        { key: 'reason', label: '审核说明', children: value.auditReason, span: 'filled' },
      ]}
    />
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
      search: false,
      render: (_, row) => (
        <Space>
          {row.avatar && /^https:\/\//i.test(row.avatar) && (
            <Avatar size="small" src={row.avatar} />
          )}
          <AdminDetailLink value={row.nickname ?? row.id} onDetail={() => setUserDetail(row.id)} />
        </Space>
      ),
    },
    {
      title: '上级推广员',
      dataIndex: 'bindNickname',
      search: false,
      render: (_, row) => row.bindNickname || row.bindUserId || '未绑定',
    },
    { title: '可用佣金（元）', dataIndex: 'brokeragePrice', search: false, align: 'right' },
    { title: '冻结佣金（元）', dataIndex: 'frozenPrice', search: false, align: 'right' },
    { title: '一级推广人数', dataIndex: 'firstLevelCount', search: false },
    { title: '二级推广人数', dataIndex: 'secondLevelCount', search: false },
    {
      title: '分销状态',
      dataIndex: 'brokerageEnabled',
      valueType: 'select',
      valueEnum: { true: '已开通', false: '未开通' },
      renderText: (_, row) => (row.brokerageEnabled ? '已开通' : '未开通'),
    },
    { title: '会员编号', dataIndex: 'id', fieldProps: { maxLength: 19 } },
    { title: '开通时间', dataIndex: 'brokerageTime', search: false },
    { title: '绑定时间', dataIndex: 'bindUserTime', search: false },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      width: 260,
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
    { title: '会员编号', dataIndex: 'userId' },
    { title: '业务', dataIndex: 'bizType', valueType: 'select', valueEnum: BIZ },
    { title: '业务编号', dataIndex: 'bizId', search: false },
    { title: '标题', dataIndex: 'title', search: false },
    { title: '说明', dataIndex: 'description', search: false },
    { title: '来源会员', dataIndex: 'sourceUserId', search: false },
    { title: '来源层级', dataIndex: 'sourceUserLevel', search: false },
    { title: '佣金（元）', dataIndex: 'price', search: false, align: 'right' },
    { title: '当前总佣金（元）', dataIndex: 'totalPrice', search: false, align: 'right' },
    { title: '状态', dataIndex: 'status', valueType: 'select', valueEnum: STATUS },
    { title: '冻结天数', dataIndex: 'frozenDays', search: false },
    { title: '解冻时间', dataIndex: 'unfreezeTime', search: false },
    { title: '创建时间', dataIndex: 'createTime', search: false },
  ];
  const withdrawColumns: ProColumns<BrokerageWithdraw>[] = [
    {
      title: '提现单号',
      dataIndex: 'id',
      search: false,
      render: (_, row) => (
        <AdminDetailLink value={row.id} onDetail={() => setWithdrawDetail(row)} />
      ),
    },
    { title: '会员编号', dataIndex: 'userId' },
    { title: '申请金额（元）', dataIndex: 'price', search: false, align: 'right' },
    { title: '手续费（元）', dataIndex: 'feePrice', search: false, align: 'right' },
    { title: '应到账（元）', search: false, align: 'right', render: (_, row) => netPrice(row) },
    {
      title: '方式',
      dataIndex: 'type',
      valueType: 'select',
      valueEnum: WITHDRAW_TYPE,
      search: false,
    },
    { title: '收款人', dataIndex: 'userName', search: false },
    { title: '状态', dataIndex: 'status', valueType: 'select', valueEnum: WITHDRAW_STATUS },
    { title: '审核说明', dataIndex: 'auditReason', search: false },
    { title: '申请时间', dataIndex: 'createTime', search: false },
    { title: '审核时间', dataIndex: 'auditTime', search: false },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      width: 244,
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
                {users.isError && (
                  <Alert
                    type="error"
                    title="分销用户读取失败"
                    description={String(users.error)}
                    action={<Button onClick={() => void users.refetch()}>重试</Button>}
                  />
                )}
                <AdminProTable<BrokerageUser>
                  knownTotal={users.isSuccess && !users.isFetching ? users.data?.total : undefined}
                  rememberContext="main"
                  rowKey="id"
                  options={{ reload: false }}
                  columns={userColumns}
                  dataSource={users.isError ? [] : (users.data?.records ?? [])}
                  loading={users.isFetching}
                  scroll={{ x: 1600 }}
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
                {records.isError && (
                  <Alert
                    type="error"
                    title="佣金记录读取失败"
                    description={String(records.error)}
                    action={<Button onClick={() => void records.refetch()}>重试</Button>}
                  />
                )}
                <AdminProTable<BrokerageRecord>
                  knownTotal={
                    records.isSuccess && !records.isFetching ? records.data?.total : undefined
                  }
                  rememberContext="list-2"
                  rowKey="id"
                  options={{ reload: false }}
                  columns={recordColumns}
                  dataSource={records.isError ? [] : (records.data?.records ?? [])}
                  loading={records.isFetching}
                  scroll={{ x: 1700 }}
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
                {withdrawals.isError && (
                  <Alert
                    type="error"
                    title="提现记录读取失败"
                    description={String(withdrawals.error)}
                    action={<Button onClick={() => void withdrawals.refetch()}>重试</Button>}
                  />
                )}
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
                  dataSource={withdrawals.isError ? [] : (withdrawals.data?.records ?? [])}
                  loading={withdrawals.isFetching}
                  scroll={{ x: 1550 }}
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
