import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { useState } from 'react';
import { Alert, Button, Empty } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { usePermission } from '@/shared/hooks/usePermission';
import {
  getRecords,
  getUsers,
  type BrokerageRecord,
  type BrokerageUser,
} from '../api/brokerageApi';

const PAGE = { pageNum: 1, pageSize: 20 };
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

export function BrokerageMemberHistory({ memberId }: { memberId: string }) {
  const { can } = usePermission();
  const allowed = can('trade:brokerage:list');
  const [tab, setTab] = useState('profile');
  const childrenPage = usePage();
  const recordsPage = usePage();
  const user = useQuery({
    queryKey: ['brokerage', 'users', 'member-detail', memberId],
    queryFn: async () => {
      const result = await getUsers({ userId: memberId, pageNum: 1, pageSize: 1 });
      if (result.records.some((row) => row.id !== memberId))
        throw Error('分销会员精确筛选未生效，已停止展示');
      return result.records[0] ?? null;
    },
    enabled: allowed && tab === 'profile',
  });
  const children = useQuery({
    queryKey: ['brokerage', 'users', { bindUserId: memberId }, childrenPage.page],
    queryFn: async () => {
      const data = await getUsers({ bindUserId: memberId, ...childrenPage.page });
      if (data.records.some((row) => row.bindUserId !== memberId))
        throw Error('分销下级查询结果不匹配，已停止展示');
      return data;
    },
    enabled: allowed && tab === 'children',
  });
  const records = useQuery({
    queryKey: ['brokerage', 'records', { userId: memberId }, recordsPage.page],
    queryFn: async () => {
      const data = await getRecords({ userId: memberId, ...recordsPage.page });
      if (data.records.some((row) => row.userId !== memberId))
        throw Error('佣金记录不属于当前会员，已停止展示');
      return data;
    },
    enabled: allowed && tab === 'records',
  });
  if (!allowed) return null;
  return (
    <AdminDetailTabs
      activeKey={tab}
      onChange={setTab}
      items={[
        {
          key: 'profile',
          label: '分销档案',
          children: (
            <AdminDetailSection
              title="分销档案"
              compact
              items={
                user.data
                  ? [
                      {
                        key: 'enabled',
                        label: '分销资格',
                        children: user.data.brokerageEnabled ? '已开通' : '未开通',
                      },
                      {
                        key: 'bind',
                        label: '上级推广员',
                        children: user.data.bindNickname ?? user.data.bindUserId ?? '未绑定',
                      },
                      {
                        key: 'available',
                        label: '可用佣金（元）',
                        children: user.data.brokeragePrice,
                      },
                      {
                        key: 'recovery',
                        label: '待追缴佣金（元）',
                        children: user.data.recoveryPrice,
                      },
                      { key: 'frozen', label: '冻结佣金（元）', children: user.data.frozenPrice },
                      { key: 'first', label: '一级推广人数', children: user.data.firstLevelCount },
                      {
                        key: 'second',
                        label: '二级推广人数',
                        children: user.data.secondLevelCount,
                      },
                      { key: 'time', label: '开通时间', children: user.data.brokerageTime },
                      { key: 'bindTime', label: '绑定时间', children: user.data.bindUserTime },
                    ]
                  : undefined
              }
            >
              {user.isError ? (
                <Alert
                  type="error"
                  title="分销档案读取失败"
                  description={String(user.error)}
                  action={<Button onClick={() => void user.refetch()}>重试</Button>}
                />
              ) : user.isPending ? (
                <Alert type="info" title="正在读取分销档案..." />
              ) : user.data === null ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="未建立分销档案" />
              ) : null}
            </AdminDetailSection>
          ),
        },
        {
          key: 'children',
          label: '一级推广会员',
          children: (
            <AdminDetailSection title="一级推广会员" compact>
              {children.isError ? (
                <Alert
                  type="error"
                  title="推广关系读取失败"
                  description={String(children.error)}
                  action={<Button onClick={() => void children.refetch()}>重试</Button>}
                />
              ) : (
                <Table<BrokerageUser>
                  rowKey="id"
                  size="small"
                  loading={children.isFetching}
                  dataSource={children.data?.records ?? []}
                  pagination={childrenPage.pagination(children.data?.total ?? 0)}
                  columns={[
                    { title: '会员编号', dataIndex: 'id' },
                    { title: '昵称', dataIndex: 'nickname' },
                    {
                      title: '资格',
                      render: (_, row) => (row.brokerageEnabled ? '已开通' : '未开通'),
                    },
                    { title: '绑定时间', dataIndex: 'bindUserTime' },
                  ]}
                />
              )}
            </AdminDetailSection>
          ),
        },
        {
          key: 'records',
          label: '佣金记录',
          children: (
            <AdminDetailSection title="佣金与推广订单来源记录" compact>
              <Alert type="info" title="以下为实际佣金业务流水，不代表全部推广订单或销售额。" />
              {records.isError ? (
                <Alert
                  type="error"
                  title="佣金记录读取失败"
                  description={String(records.error)}
                  action={<Button onClick={() => void records.refetch()}>重试</Button>}
                />
              ) : (
                <Table<BrokerageRecord>
                  rowKey="id"
                  size="small"
                  loading={records.isFetching}
                  dataSource={records.data?.records ?? []}
                  pagination={recordsPage.pagination(records.data?.total ?? 0)}
                  columns={[
                    { title: '业务编号', dataIndex: 'bizId' },
                    { title: '业务标题', dataIndex: 'title' },
                    { title: '来源会员', dataIndex: 'sourceUserId' },
                    { title: '来源层级', dataIndex: 'sourceUserLevel' },
                    { title: '佣金（元）', dataIndex: 'price', align: 'right' },
                    { title: '佣金变更后金额（元）', dataIndex: 'totalPrice', align: 'right' },
                    { title: '创建时间', dataIndex: 'createTime' },
                  ]}
                />
              )}
            </AdminDetailSection>
          ),
        },
      ]}
    />
  );
}
