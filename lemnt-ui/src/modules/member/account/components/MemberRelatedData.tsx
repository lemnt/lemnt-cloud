import { useState } from 'react';
import { Alert, Button, Table } from 'antd';
import type { TableColumnsType } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { usePermission } from '@/shared/hooks/usePermission';
import { getCouponRecords } from '@/modules/mall/checkout/api/checkoutApi';
import type { CouponManagementRecord } from '@/modules/mall/checkout/types';
import { couponStatusEnum } from '@/modules/mall/checkout/constants';
import { getWallet } from '@/modules/trade/payment/api/walletApi';
import { WalletTransactions } from '@/modules/trade/payment/components/WalletTransactions';
import { BrokerageMemberHistory } from '@/modules/trade/brokerage/components/BrokerageMemberHistory';
import { getMemberRecords } from '../api/memberApi';
import {
  memberKeys,
  recordLabels,
  recordPermissions,
  pointBusinessTypeEnum,
  experienceBusinessTypeEnum,
  type MemberRecord,
  type RecordKind,
} from '../types';

const PAGE = { pageNum: 1, pageSize: 20 };
const amount = (value: string | null | undefined) => value ?? '未记录';

function usePage() {
  const [page, setPage] = useState(PAGE);
  return {
    page,
    pagination: (total: number) => ({
      current: page.pageNum,
      pageSize: page.pageSize,
      total,
      showSizeChanger: true,
      onChange: (pageNum: number, pageSize: number) => setPage({ pageNum, pageSize }),
    }),
  };
}

function ensureMember<T extends { memberId: string }>(rows: T[], memberId: string): T[] {
  if (rows.some((row) => row.memberId !== memberId))
    throw Error('服务端返回的记录不属于当前会员，已停止展示');
  return rows;
}

function MemberLedgerPanel({ memberId, kind }: { memberId: string; kind: RecordKind }) {
  const { can } = usePermission();
  const { page, pagination } = usePage();
  const allowed = can(recordPermissions[kind]);
  const query = { memberId, ...page };
  const result = useQuery({
    queryKey: memberKeys.records(kind, query),
    queryFn: async () => {
      const data = await getMemberRecords(kind, query);
      return { ...data, records: ensureMember(data.records, memberId) };
    },
    enabled: allowed,
  });
  const columns: TableColumnsType<MemberRecord> =
    kind === 'signin-records'
      ? [
          { title: '签到日期', dataIndex: 'signDate' },
          { title: '连续天数', dataIndex: 'day' },
          { title: '奖励积分', dataIndex: 'point' },
          { title: '奖励经验', dataIndex: 'experience' },
          { title: '记录时间', dataIndex: 'createTime' },
        ]
      : kind === 'level-records'
        ? [
            { title: '等级编号', dataIndex: 'levelId' },
            { title: '变更后经验', dataIndex: 'experience' },
            { title: '等级快照', dataIndex: 'level' },
            { title: '折扣', dataIndex: 'discountPercent' },
            { title: '记录经验值', dataIndex: 'recordExperience' },
            { title: '描述', dataIndex: 'description' },
            { title: '原因', dataIndex: 'reason' },
            { title: '时间', dataIndex: 'createTime' },
          ]
        : [
            { title: '标题', dataIndex: 'title' },
            {
              title: '业务类型',
              render: (_, row) => {
                const type = kind === 'point-records' ? row.pointBizType : row.experienceBizType;
                const labels: Record<number, { text: string }> =
                  kind === 'point-records' ? pointBusinessTypeEnum : experienceBusinessTypeEnum;
                return type == null
                  ? (row.bizType ?? '未记录')
                  : (labels[type]?.text ?? String(type));
              },
            },
            { title: '变化值', dataIndex: 'delta', align: 'right' },
            { title: '变化后余额', dataIndex: 'balance', align: 'right' },
            { title: '业务编号', dataIndex: 'bizNo' },
            { title: '说明', dataIndex: 'description' },
            { title: '原因', dataIndex: 'reason' },
            { title: '时间', dataIndex: 'createTime' },
          ];
  if (!allowed) return null;
  return (
    <AdminDetailSection title={recordLabels[kind]} compact>
      {result.isError ? (
        <Alert
          type="error"
          title={recordLabels[kind] + '读取失败'}
          description={String(result.error)}
          action={<Button onClick={() => void result.refetch()}>重试</Button>}
        />
      ) : (
        <Table<MemberRecord>
          rowKey="id"
          size="small"
          loading={result.isFetching}
          dataSource={result.data?.records ?? []}
          columns={columns}
          scroll={{ x: 'max-content' }}
          pagination={pagination(result.data?.total ?? 0)}
        />
      )}
    </AdminDetailSection>
  );
}

function MemberCouponPanel({ memberId }: { memberId: string }) {
  const { can } = usePermission();
  const { page, pagination } = usePage();
  const allowed = can('mall:coupon:list');
  const result = useQuery({
    queryKey: ['mall-checkout', 'coupons', memberId, 'management', page],
    queryFn: async () => {
      const data = await getCouponRecords({ memberId, ...page });
      return { ...data, data: ensureMember(data.data, memberId) };
    },
    enabled: allowed,
  });
  if (!allowed) return null;
  return (
    <AdminDetailSection title="持有优惠券（发券时快照）" compact>
      {result.isError ? (
        <Alert
          type="error"
          title="优惠券读取失败"
          description={String(result.error)}
          action={<Button onClick={() => void result.refetch()}>重试</Button>}
        />
      ) : (
        <Table<CouponManagementRecord>
          rowKey="id"
          size="small"
          loading={result.isFetching}
          dataSource={result.data?.data ?? []}
          pagination={pagination(result.data?.total ?? 0)}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '券编号', dataIndex: 'id' },
            {
              title: '模板编号',
              dataIndex: 'templateId',
              render: (_, row) => (
                <BusinessDetailLink target="couponTemplate" value={row.templateId} />
              ),
            },
            { title: '券名称', render: (_, row) => row.terms?.name ?? '未记录' },
            {
              title: '优惠',
              render: (_, row) =>
                !row.terms
                  ? '未记录'
                  : row.terms.kind === 'FIXED'
                    ? `减 ${amount(row.terms.fixedAmount)} 元`
                    : row.terms.discountPercent == null
                      ? '未记录'
                      : `${row.terms.discountPercent / 10} 折`,
            },
            { title: '门槛（元）', render: (_, row) => amount(row.terms?.threshold) },
            { title: '状态', render: (_, row) => couponStatusEnum[row.status]?.text ?? row.status },
            { title: '生效时间', render: (_, row) => row.terms?.validFrom ?? '未记录' },
            { title: '到期时间', render: (_, row) => row.terms?.validUntil ?? '未记录' },
            {
              title: '使用订单',
              dataIndex: 'orderNo',
              render: (_, row) => <BusinessDetailLink target="order" value={row.orderNo} />,
            },
            { title: '核销时间', dataIndex: 'useTime' },
          ]}
        />
      )}
    </AdminDetailSection>
  );
}

function MemberWalletPanel({ memberId }: { memberId: string }) {
  const { can } = usePermission();
  const allowed = can('trade:wallet:list') && can('trade:wallet:query');
  const detail = useQuery({
    queryKey: ['trade:wallet', 'detail', memberId],
    queryFn: async () => {
      const value = await getWallet(memberId);
      if (value.memberId !== memberId) throw Error('返回的钱包不属于当前会员');
      return value;
    },
    enabled: allowed,
  });
  if (!allowed) return null;
  if (detail.isError)
    return (
      <Alert
        type="error"
        title="会员钱包读取失败"
        description={String(detail.error)}
        action={<Button onClick={() => void detail.refetch()}>重试</Button>}
      />
    );
  if (!detail.data) return <Alert type="info" title="正在读取会员钱包..." />;
  const value = detail.data;
  return (
    <>
      <AdminDetailSection
        title="会员钱包"
        compact
        items={[
          { key: 'balance', label: '可用余额（元）', children: value.balance },
          { key: 'freeze', label: '冻结金额（元）', children: value.freezePrice },
          { key: 'expense', label: '累计净消费（元）', children: value.totalExpense },
          { key: 'recharge', label: '累计充值（元）', children: value.totalRecharge },
        ]}
      />
      <WalletTransactions memberId={memberId} />
    </>
  );
}

/** 每个明细面板只在所属权限存在时挂载，按真实会员编号分页查询。 */
export function MemberRelatedData({ memberId }: { memberId: string }) {
  const { can } = usePermission();
  const ledgerTabs = (Object.keys(recordLabels) as RecordKind[])
    .filter((kind) => can(recordPermissions[kind]))
    .map((kind) => ({
      key: kind,
      label: recordLabels[kind],
      children: <MemberLedgerPanel memberId={memberId} kind={kind} />,
    }));
  const items = [
    ...ledgerTabs,
    ...(can('mall:coupon:list')
      ? [
          {
            key: 'coupons',
            label: '持有优惠券',
            children: <MemberCouponPanel memberId={memberId} />,
          },
        ]
      : []),
    ...(can('trade:wallet:list') && can('trade:wallet:query')
      ? [{ key: 'wallet', label: '余额变动', children: <MemberWalletPanel memberId={memberId} /> }]
      : []),
    ...(can('trade:brokerage:list')
      ? [
          {
            key: 'brokerage',
            label: '分销关系',
            children: <BrokerageMemberHistory memberId={memberId} />,
          },
        ]
      : []),
  ];
  if (!items.length) return null;
  return <AdminDetailTabs items={items} destroyOnHidden />;
}
