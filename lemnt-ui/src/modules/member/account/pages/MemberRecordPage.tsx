import { useAdminListState } from '@/shared/hooks/useAdminListState';
import { type ProColumns } from '@ant-design/pro-components';
import { Button, Result, Space, Tabs, Typography } from 'antd';
import { BusinessDetailLink } from '@/shared/components/BusinessDetailLink';
import { useQuery } from '@tanstack/react-query';
import { AdminProTable } from '@/shared/components/AdminProTable';
import { AdminListPage } from '@/shared/components/AdminListPage';
import { usePermission } from '@/shared/hooks/usePermission';
import { getMemberRecords } from '../api/memberApi';
import {
  memberKeys,
  recordPermissions,
  recordLabels,
  pointBusinessTypeEnum,
  experienceBusinessTypeEnum,
} from '../types';
import type { RecordKind, MemberPageQuery, MemberRecord } from '../types';
export default function MemberRecordPage() {
  const { can } = usePermission();
  const allowed = (Object.keys(recordLabels) as RecordKind[]).filter((k) =>
    can(recordPermissions[k]),
  );
  const [selected, setSelected] = useAdminListState<RecordKind | undefined>('selected', undefined);
  const kind = selected && allowed.includes(selected) ? selected : allowed[0];
  if (!kind) return <Result status="403" title="没有会员记录查询权限" />;
  return (
    <AdminListPage title="会员记录">
      <Tabs
        className="admin-section-tabs"
        activeKey={kind}
        destroyOnHidden
        items={allowed.map((key) => ({
          key,
          label: recordLabels[key],
          children: <MemberRecordList kind={key} />,
        }))}
        onChange={(key) => {
          const next = allowed.find((value) => value === key);
          if (next) setSelected(next);
        }}
      />
    </AdminListPage>
  );
}

function MemberRecordList({ kind }: { kind: RecordKind }) {
  const { can } = usePermission();
  const [query, setQuery] = useAdminListState<MemberPageQuery>(
    'query',
    {
      pageNum: 1,
      pageSize: 20,
    },
    kind,
  );
  const rows = useQuery({
    queryKey: memberKeys.records(kind, query),
    queryFn: () => getMemberRecords(kind, query),
    enabled: can(recordPermissions[kind]),
  });
  const columns: ProColumns<MemberRecord>[] = [
    {
      title: '会员',
      key: 'member',
      width: 200,
      search: false,
      render: (_, row) => (
        <Space orientation="vertical" size={0}>
          <BusinessDetailLink target="member" value={row.memberId}>
            {row.nickname || row.memberId}
          </BusinessDetailLink>
          {row.nickname && <Typography.Text type="secondary">{row.memberId}</Typography.Text>}
        </Space>
      ),
    },
    { title: '记录编号', dataIndex: 'id', width: 170, search: false },
    { title: '会员编号', dataIndex: 'memberId', hideInTable: true },
    ...(['signin-records', 'point-records'].includes(kind)
      ? [{ title: '会员昵称', dataIndex: 'nickname', hideInTable: true }]
      : []),
    ...(kind === 'signin-records'
      ? [
          { title: '签到日期', dataIndex: 'signDate', search: false, width: 112 },
          {
            title: '连续签到天数',
            dataIndex: 'day',
            width: 130,
            align: 'right' as const,
            valueType: 'digit' as const,
            fieldProps: { min: 1, precision: 0 },
          },
          { title: '签到时间', dataIndex: 'createTime', search: false, width: 168 },
          {
            title: '奖励积分',
            dataIndex: 'point',
            search: false,
            width: 100,
            align: 'right' as const,
          },
          {
            title: '奖励经验',
            dataIndex: 'experience',
            search: false,
            width: 100,
            align: 'right' as const,
          },
        ]
      : kind === 'level-records'
        ? [
            { title: '等级编号', dataIndex: 'levelId', width: 170 },
            {
              title: '变更后会员经验',
              dataIndex: 'experience',
              width: 132,
              align: 'right' as const,
            },
            { title: '变更时等级', dataIndex: 'level', width: 112 },
            { title: '变更时折扣', dataIndex: 'discountPercent', width: 112 },
            {
              title: '记录经验值',
              dataIndex: 'recordExperience',
              width: 112,
              align: 'right' as const,
              tooltip: '手工调整为本次经验增减；自动升级为目标等级经验门槛',
            },
            { title: '描述快照', dataIndex: 'description', width: 220, ellipsis: true },
            { title: '原因', dataIndex: 'reason', width: 180, ellipsis: true },
            { title: '时间', dataIndex: 'createTime', width: 168 },
          ]
        : [
            ...(kind === 'point-records'
              ? [
                  {
                    title: '业务类型',
                    dataIndex: 'pointBizType',
                    width: 152,
                    valueType: 'select' as const,
                    valueEnum: pointBusinessTypeEnum,
                  },
                  { title: '积分标题', dataIndex: 'title', width: 160, ellipsis: true },
                  { title: '积分描述', dataIndex: 'description', width: 200, ellipsis: true },
                ]
              : []),
            ...(kind === 'experience-records'
              ? [
                  {
                    title: '业务类型',
                    dataIndex: 'experienceBizType',
                    width: 152,
                    valueType: 'select' as const,
                    valueEnum: experienceBusinessTypeEnum,
                  },
                  { title: '经验标题', dataIndex: 'title', width: 160, ellipsis: true },
                  { title: '经验描述', dataIndex: 'description', width: 200, ellipsis: true },
                ]
              : []),
            { title: '变更值', dataIndex: 'delta', width: 100, align: 'right' as const },
            { title: '变更后余额', dataIndex: 'balance', width: 112, align: 'right' as const },
            { title: '原业务码', dataIndex: 'bizType', width: 140, ellipsis: true },
            { title: '业务编号', dataIndex: 'bizNo', width: 170, ellipsis: true },
            { title: '原因', dataIndex: 'reason', width: 180, ellipsis: true },
            { title: '时间', dataIndex: 'createTime', width: 168 },
          ]
    ).map((c) => ({
      ...c,
      search:
        (kind === 'signin-records' && c.dataIndex === 'day') ||
        (kind === 'level-records' && c.dataIndex === 'levelId') ||
        (kind === 'point-records' && ['bizType', 'pointBizType', 'title'].includes(c.dataIndex)) ||
        (kind === 'experience-records' &&
          ['experienceBizType', 'bizNo', 'title'].includes(c.dataIndex)),
    })),
    ...(kind === 'point-records'
      ? [
          {
            title: '收支方向',
            dataIndex: 'direction',
            valueType: 'select' as const,
            valueEnum: { income: '收入', expense: '支出' },
            hideInTable: true,
          },
        ]
      : []),
    {
      title: '创建时间范围',
      dataIndex: 'createTimeRange',
      valueType: 'dateTimeRange',
      hideInTable: true,
    },
  ];
  return (
    <AdminProTable<MemberRecord>
      fitContent
      knownTotal={rows.isSuccess && !rows.isFetching ? rows.data?.total : undefined}
      rememberContext="main"
      rememberScope={kind}
      key={kind}
      dateFormatter="string"
      rowKey="id"
      columns={columns}
      dataSource={rows.data?.records ?? []}
      loading={rows.isFetching}
      workspaceColumns={{
        defaultHidden: [
          'id',
          'description',
          'reason',
          'bizType',
          'bizNo',
          'levelId',
          'recordExperience',
          'discountPercent',
        ],
      }}
      loadError={
        rows.isError ? { description: String(rows.error), retry: () => rows.refetch() } : undefined
      }
      toolBarRender={() => [
        <Button key="refresh" onClick={() => rows.refetch()} loading={rows.isFetching}>
          刷新
        </Button>,
      ]}
      onSubmit={(v) =>
        setQuery({
          ...query,
          pageNum: 1,
          nickname:
            ['signin-records', 'point-records'].includes(kind) && typeof v.nickname === 'string'
              ? v.nickname
              : undefined,
          pointBizType:
            kind === 'point-records' && v.pointBizType != null && v.pointBizType !== ''
              ? Number(v.pointBizType)
              : undefined,
          bizType:
            kind === 'point-records' && typeof v.bizType === 'string' ? v.bizType : undefined,
          experienceBizType:
            kind === 'experience-records' &&
            v.experienceBizType != null &&
            v.experienceBizType !== ''
              ? Number(v.experienceBizType)
              : undefined,
          bizNo: kind === 'experience-records' && typeof v.bizNo === 'string' ? v.bizNo : undefined,
          title:
            ['point-records', 'experience-records'].includes(kind) && typeof v.title === 'string'
              ? v.title
              : undefined,
          addStatus:
            kind === 'point-records' && (v.direction === 'income' || v.direction === 'expense')
              ? v.direction === 'income'
              : undefined,
          startTime: Array.isArray(v.createTimeRange) ? v.createTimeRange[0] : undefined,
          endTime: Array.isArray(v.createTimeRange) ? v.createTimeRange[1] : undefined,
          day:
            kind === 'signin-records' && v.day != null && v.day !== '' ? Number(v.day) : undefined,
          levelId:
            kind === 'level-records' && typeof v.levelId === 'string' ? v.levelId : undefined,
          memberId: typeof v.memberId === 'string' ? v.memberId : undefined,
        })
      }
      onReset={() => setQuery({ pageNum: 1, pageSize: 20 })}
      pagination={{
        current: query.pageNum,
        pageSize: query.pageSize,
        total: rows.data?.total ?? 0,
        onChange: (pageNum, pageSize) => setQuery({ ...query, pageNum, pageSize }),
      }}
    />
  );
}
