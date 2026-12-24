import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Drawer, Table } from 'antd';
import {
  AdminDateRangeFilter,
  AdminStatisticCard,
  AdminStatisticGrid,
  AdminStatisticsContent,
  AdminStatisticsSection,
} from '@/shared/components/AdminStatisticsPage';
import type { AreaNode } from '@/modules/system/area/api/areaApi';
import {
  getMemberGrowth,
  getMemberStatistics,
  type MemberDistribution,
  type MemberStatisticsRange,
} from '../api/memberApi';

interface Props {
  open: boolean;
  onClose: () => void;
  provinces?: AreaNode[];
  areasLoading: boolean;
  onRetryAreas: () => void;
}

/** 以系统地区树的真实父子关系归并到省。无法解析的档案保留在未知组。 */
export function provinceDistribution(areas: MemberDistribution[], provinces: AreaNode[]) {
  const provinceByArea = new Map<number, AreaNode>();
  function visit(node: AreaNode, province: AreaNode) {
    provinceByArea.set(node.id, province);
    node.children.forEach((child) => visit(child, province));
  }
  provinces.forEach((province) => visit(province, province));

  const byProvince = new Map<number, { id: number; name: string; count: number }>();
  for (const { value, count } of areas) {
    const province = value == null ? undefined : provinceByArea.get(value);
    const id = province?.id ?? 0;
    const row = byProvince.get(id);
    if (row) row.count += count;
    else byProvince.set(id, { id, name: province?.name ?? '未知', count });
  }
  return [...byProvince.values()].sort((a, b) => b.count - a.count || a.id - b.id);
}

const sexLabels: Record<number, string> = { 0: '未知', 1: '男', 2: '女' };

interface MemberGrowthOverviewProps {
  data?: Awaited<ReturnType<typeof getMemberGrowth>>;
  loading: boolean;
}

/** 仅展示已读取的实际会员规模；新增环比不属于活跃人数。 */
export function MemberGrowthOverview({ data, loading }: MemberGrowthOverviewProps) {
  const rate = data?.newCountGrowth;
  const growthText = rate == null ? '—' : `${rate > 0 ? '+' : ''}${rate}%`;
  return (
    <AdminStatisticGrid columns={4}>
      <AdminStatisticCard title="会员总数" value={data?.totalCount} loading={loading} />
      <AdminStatisticCard
        title="区间新增"
        value={data?.newCount}
        loading={loading}
        description={`新增环比：${growthText}`}
      />
      <AdminStatisticCard title="区间活跃" value={data?.activeCount} loading={loading} />
      <AdminStatisticCard title="今日新增" value={data?.todayCount} loading={loading} />
    </AdminStatisticGrid>
  );
}

export default function MemberStatisticsDrawer({
  open,
  onClose,
  provinces,
  areasLoading,
  onRetryAreas,
}: Props) {
  const [range, setRange] = useState<MemberStatisticsRange>();
  const stats = useQuery({
    queryKey: ['member', 'statistics', range],
    queryFn: () => getMemberStatistics(range!),
    enabled: open && !!range,
  });
  const growth = useQuery({
    queryKey: ['member', 'growth', range],
    queryFn: () => getMemberGrowth(range!),
    enabled: open && !!range,
  });

  const statsData = stats.isError ? undefined : stats.data;

  return (
    <Drawer title="会员统计" open={open} onClose={onClose} size="min(720px, 100vw)">
      <AdminStatisticsContent>
        <AdminDateRangeFilter onFinish={setRange} loading={stats.isFetching || growth.isFetching} />
        {growth.isError && (
          <Alert
            type="error"
            title="会员规模与增长读取失败"
            description={String(growth.error)}
            action={<Button onClick={() => void growth.refetch()}>重试</Button>}
          />
        )}
        <MemberGrowthOverview
          data={growth.isError ? undefined : growth.data}
          loading={growth.isFetching}
        />
        {stats.isError && (
          <Alert
            type="error"
            title="会员统计读取失败"
            description={String(stats.error)}
            action={<Button onClick={() => void stats.refetch()}>重试</Button>}
          />
        )}
        {statsData && (
          <>
            <AdminStatisticsSection title="每日新增会员">
              <Table
                size="small"
                rowKey="date"
                dataSource={statsData.registrations}
                loading={stats.isFetching}
                scroll={{ x: 'max-content' }}
                pagination={{ pageSize: 10, showSizeChanger: false }}
                columns={[
                  { title: '注册日期', dataIndex: 'date' },
                  { title: '新增人数', dataIndex: 'count', align: 'right' },
                ]}
              />
            </AdminStatisticsSection>
            <AdminStatisticsSection title="当前会员性别分布">
              <Table
                size="small"
                rowKey={(row) => String(row.value)}
                dataSource={statsData.sexes}
                loading={stats.isFetching}
                scroll={{ x: 'max-content' }}
                pagination={false}
                columns={[
                  { title: '性别', render: (_, row) => sexLabels[row.value ?? 0] ?? '未知' },
                  { title: '人数', dataIndex: 'count', align: 'right' },
                ]}
              />
            </AdminStatisticsSection>
            <AdminStatisticsSection title="当前会员地区分布">
              {!provinces && !areasLoading ? (
                <Alert
                  type="error"
                  title="地区字典读取失败"
                  action={<Button onClick={onRetryAreas}>重试</Button>}
                />
              ) : (
                <Table
                  size="small"
                  rowKey="id"
                  loading={areasLoading || stats.isFetching}
                  dataSource={provinces ? provinceDistribution(statsData.areas, provinces) : []}
                  scroll={{ x: 'max-content' }}
                  pagination={{ pageSize: 10, showSizeChanger: false }}
                  columns={[
                    { title: '省级行政区', dataIndex: 'name' },
                    { title: '人数', dataIndex: 'count', align: 'right' },
                  ]}
                />
              )}
            </AdminStatisticsSection>
          </>
        )}
      </AdminStatisticsContent>
    </Drawer>
  );
}
