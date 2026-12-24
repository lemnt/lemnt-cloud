import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { AdminDetailLink } from '@/shared/components/AdminDetailLink';
import { LIST_ACTION } from '@/shared/components/listActions';
import { useRef, useState } from 'react';
import { ProFormText, ProFormTextArea, type ProColumns } from '@ant-design/pro-components';
import { Alert, App, Button, Descriptions, Drawer, Result } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { AdminModalForm } from '@/shared/components/AdminModalForm';
import { usePermission } from '@/shared/hooks/usePermission';
import * as api from '../api/walletApi';
import { WalletTransactions } from '../components/WalletTransactions';

function newRequestNo() {
  return 'ADJ-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

/** 会员钱包：查看余额与流水，人工调整以 requestNo 幂等。 */
export function WalletPage() {
  const { can } = usePermission(),
    { message, modal } = App.useApp(),
    cache = useQueryClient();
  const prefix = 'trade:wallet';
  const [params, setParams] = useSearchParams();
  const rawId = params.get('memberId') ?? '';
  const linkedId =
    /^[1-9]\d{0,18}$/.test(rawId) && BigInt(rawId) <= 9223372036854775807n ? rawId : undefined;
  const filters = { memberId: linkedId };
  const invalidLinkedId = !!rawId && !linkedId;
  const adjusting = useRef(false);
  const [walletPage, setWalletPage] = useAdminListState('wallet-page', {
    memberId: linkedId,
    pageNum: 1,
    pageSize: 20,
  });
  const page = {
    pageNum: walletPage.memberId === linkedId ? walletPage.pageNum : 1,
    pageSize: walletPage.pageSize,
  };
  const setPage = (value: { pageNum: number; pageSize: number }) =>
    setWalletPage({ ...value, memberId: linkedId });
  const [detailMember, setDetailMember] = useState<string>();
  const [adjustMember, setAdjustMember] = useState<string>();
  const rows = useQuery({
    queryKey: [prefix, filters, page],
    queryFn: () => api.getWallets({ ...filters, ...page }),
    enabled: can(prefix + ':list') && !invalidLinkedId,
  });
  const detail = useQuery({
    queryKey: [prefix, 'detail', detailMember],
    queryFn: () => api.getWallet(detailMember ?? ''),
    enabled: !!detailMember && can(prefix + ':query'),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const adjust = useMutation({
    mutationFn: (values: api.WalletAdjustValues) => api.adjustWallet(adjustMember ?? '', values),
  });
  async function refresh() {
    try {
      await cache.invalidateQueries({ queryKey: [prefix] }, { throwOnError: true });
    } catch {
      message.warning('操作已成功，刷新失败请重试');
    }
  }
  const columns: ProColumns<api.Wallet>[] = [
    {
      title: '钱包编号',
      dataIndex: 'id',
      search: false,
      render: (_, row) => (
        <AdminDetailLink
          value={row.id}
          onDetail={can(prefix + ':query') ? () => setDetailMember(row.memberId) : undefined}
        />
      ),
    },
    { title: '会员编号', dataIndex: 'memberId', initialValue: rawId || undefined },
    { title: '可用余额', dataIndex: 'balance', search: false },
    { title: '冻结金额', dataIndex: 'freezePrice', search: false },
    { title: '累计净消费', dataIndex: 'totalExpense', search: false },
    { title: '累计充值', dataIndex: 'totalRecharge', search: false },
    { title: '创建时间', dataIndex: 'createTime', search: false },
    {
      title: '操作',
      valueType: 'option',
      width: 172,
      fixed: 'right',
      render: (_, row) => (
        <>
          {can(prefix + ':adjust') && (
            <Button type="link" onClick={() => setAdjustMember(row.memberId)}>
              {LIST_ACTION.adjustBalance}
            </Button>
          )}
        </>
      ),
    },
  ];
  if (!can(prefix + ':list')) return <Result status="403" title="没有钱包列表权限" />;
  const value = detail.data;
  return (
    <AdminListPage title="会员钱包">
      {invalidLinkedId && <Alert type="warning" title="会员编号不合法，请重置筛选或输入正确编号" />}
      {rows.isError && (
        <Alert
          type="error"
          title="列表读取失败"
          description={String(rows.error)}
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      )}
      <AdminProTable
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        key={rawId || 'all-wallets'}
        options={{ reload: false }}
        rowKey="id"
        columns={columns}
        dataSource={rows.isError ? [] : (rows.data?.records ?? [])}
        loading={rows.isFetching}
        scroll={{ x: 1000 }}
        toolBarRender={() => [
          <Button key="refresh" onClick={() => rows.refetch()}>
            刷新
          </Button>,
        ]}
        onSubmit={(v) => {
          const memberId =
            typeof v.memberId === 'string' ? v.memberId.trim() || undefined : undefined;
          if (
            memberId &&
            (!/^[1-9]\d{0,18}$/.test(memberId) || BigInt(memberId) > 9223372036854775807n)
          ) {
            message.warning('会员编号不合法');
            return;
          }
          setParams(memberId ? { memberId } : {}, { replace: true });
          setPage({ ...page, pageNum: 1 });
        }}
        onReset={() => {
          setParams({}, { replace: true });
          setPage({ ...page, pageNum: 1 });
        }}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: rows.data?.total ?? 0,
          onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
        }}
      />
      <Drawer
        open={!!detailMember}
        title="钱包详情"
        onClose={() => setDetailMember(undefined)}
        width="min(100vw, 1000px)"
      >
        {detail.isFetching ? (
          '正在读取…'
        ) : detail.isError ? (
          <Alert
            type="error"
            title="详情读取失败"
            description={String(detail.error)}
            action={<Button onClick={() => detail.refetch()}>重试</Button>}
          />
        ) : (
          value && (
            <>
              <Descriptions
                column={2}
                items={[
                  { key: 'member', label: '会员编号', children: value.memberId },
                  { key: 'balance', label: '可用余额', children: value.balance },
                  { key: 'freeze', label: '冻结金额', children: value.freezePrice },
                  { key: 'expense', label: '累计净消费', children: value.totalExpense },
                  { key: 'recharge', label: '累计充值', children: value.totalRecharge },
                ]}
              />
              <WalletTransactions key={value.memberId} memberId={value.memberId} />
            </>
          )
        )}
      </Drawer>
      {adjustMember && (
        <AdminModalForm<api.WalletAdjustValues>
          key={adjustMember}
          title={`调整会员 ${adjustMember} 钱包余额`}
          open
          initialValues={{ requestNo: newRequestNo(), amount: '', reason: '' }}
          submitter={{ submitButtonProps: { loading: adjust.isPending } }}
          modalProps={{ maskClosable: false, closable: !adjust.isPending }}
          onOpenChange={(open) => {
            if (!open && !adjust.isPending) setAdjustMember(undefined);
          }}
          onFinish={async (values) => {
            if (adjusting.current || adjust.isPending || !can(prefix + ':adjust')) return false;
            adjusting.current = true;
            try {
              const approved = await new Promise<boolean>((resolve) => {
                modal.confirm({
                  title: '确认钱包余额调整',
                  content: (
                    <Descriptions
                      size="small"
                      column={1}
                      items={[
                        { key: 'member', label: '会员编号', children: adjustMember },
                        { key: 'amount', label: '调整金额（元）', children: values.amount },
                        { key: 'reason', label: '调整原因', children: values.reason },
                        { key: 'request', label: '请求编号', children: values.requestNo },
                      ]}
                    />
                  ),
                  okText: '确认记账',
                  cancelText: '继续编辑',
                  onOk: () => resolve(true),
                  onCancel: () => resolve(false),
                });
              });
              if (!approved || !can(prefix + ':adjust')) return false;
              await adjust.mutateAsync(values);
              message.success('已调整余额');
              setAdjustMember(undefined);
              await refresh();
              return true;
            } catch (e) {
              message.error(String(e));
              return false;
            } finally {
              adjusting.current = false;
            }
          }}
        >
          <Alert type="warning" title="金额变更须确认后记账；余额以服务端校验及最终回执为准。" />
          <ProFormText
            name="requestNo"
            label="请求编号"
            rules={[{ required: true, whitespace: true, max: 64 }]}
            extra="用于幂等，重复提交相同编号不会重复记账"
          />
          <ProFormText
            name="amount"
            label="调整金额（元）"
            rules={[
              { required: true, whitespace: true },
              { pattern: /^-?\d{1,9}(\.\d{1,2})?$/, message: '最多两位小数' },
            ]}
            extra="正数增加余额，负数扣减；不能为0"
          />
          <ProFormTextArea
            name="reason"
            label="调整原因"
            rules={[{ required: true, whitespace: true, max: 128 }]}
            fieldProps={{ maxLength: 128, showCount: true }}
          />
        </AdminModalForm>
      )}
    </AdminListPage>
  );
}

/** 钱包转账记录：只读查询转出/转入与金额。 */
export function WalletTransferPage() {
  const { can } = usePermission();
  const prefix = 'trade:wallet-transfer';
  const [filters, setFilters] = useAdminListState<{ fromMemberId?: string; toMemberId?: string }>(
    'transfer-filters',
    {},
  );
  const [page, setPage] = useAdminListState('transfer-page', { pageNum: 1, pageSize: 20 });
  const [selected, setSelected] = useState<string>();
  const rows = useQuery({
    queryKey: [prefix, filters, page],
    queryFn: () => api.getWalletTransfers({ ...filters, ...page }),
    enabled: can(prefix + ':list'),
  });
  const detail = useQuery({
    queryKey: [prefix, 'detail', selected],
    queryFn: () => api.getWalletTransfer(selected ?? ''),
    enabled: !!selected && can(prefix + ':query'),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const columns: ProColumns<api.WalletTransfer>[] = [
    {
      title: '转账单号',
      dataIndex: 'transferNo',
      search: false,
      render: (_, row) => (
        <AdminDetailLink
          value={row.transferNo}
          onDetail={can(prefix + ':query') ? () => setSelected(row.transferNo) : undefined}
        />
      ),
    },
    { title: '转出会员', dataIndex: 'fromMemberId' },
    { title: '转入会员', dataIndex: 'toMemberId' },
    { title: '金额（元）', dataIndex: 'amount', search: false },
    { title: '状态', dataIndex: 'status', search: false },
    { title: '备注', dataIndex: 'remark', search: false, ellipsis: true },
    { title: '创建时间', dataIndex: 'createTime', search: false },
  ];
  if (!can(prefix + ':list')) return <Result status="403" title="没有钱包转账列表权限" />;
  const value = detail.data;
  return (
    <AdminListPage title="钱包转账">
      {rows.isError && (
        <Alert
          type="error"
          title="列表读取失败"
          description={String(rows.error)}
          action={<Button onClick={() => rows.refetch()}>重试</Button>}
        />
      )}
      <AdminProTable
        knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
        rememberContext="list-2"
        options={{ reload: false }}
        rowKey="id"
        columns={columns}
        dataSource={rows.isError ? [] : (rows.data?.records ?? [])}
        loading={rows.isFetching}
        scroll={{ x: 1000 }}
        toolBarRender={() => [
          <Button key="refresh" onClick={() => rows.refetch()}>
            刷新
          </Button>,
        ]}
        onSubmit={(v) => {
          setFilters({
            fromMemberId: typeof v.fromMemberId === 'string' ? v.fromMemberId : undefined,
            toMemberId: typeof v.toMemberId === 'string' ? v.toMemberId : undefined,
          });
          setPage({ ...page, pageNum: 1 });
        }}
        onReset={() => {
          setFilters({});
          setPage({ ...page, pageNum: 1 });
        }}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: rows.data?.total ?? 0,
          onChange: (pageNum, pageSize) => setPage({ pageNum, pageSize }),
        }}
      />
      <Drawer open={!!selected} title="转账详情" onClose={() => setSelected(undefined)} width={600}>
        {detail.isFetching ? (
          '正在读取…'
        ) : detail.isError ? (
          <Alert
            type="error"
            title="详情读取失败"
            description={String(detail.error)}
            action={<Button onClick={() => detail.refetch()}>重试</Button>}
          />
        ) : (
          value && (
            <Descriptions
              column={1}
              items={[
                { key: 'no', label: '转账单号', children: value.transferNo },
                { key: 'from', label: '转出会员', children: value.fromMemberId },
                { key: 'to', label: '转入会员', children: value.toMemberId },
                { key: 'amount', label: '金额（元）', children: value.amount },
                { key: 'remark', label: '备注', children: value.remark || '—' },
                { key: 'status', label: '状态', children: '成功' },
                { key: 'time', label: '创建时间', children: value.createTime || '—' },
              ]}
            />
          )
        )}
      </Drawer>
    </AdminListPage>
  );
}
