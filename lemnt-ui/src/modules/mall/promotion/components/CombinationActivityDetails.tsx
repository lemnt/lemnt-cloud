import { ActivityLifecycleTag } from './activityListPresentation';
import { Table } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { CombinationActivity } from '../types';

export function CombinationActivityDetails({ value }: { value: CombinationActivity }) {
  return (
    <>
      <AdminDetailSection
        title="活动基本信息"
        items={[
          { key: 'name', label: '名称', children: value.name },
          { key: 'spu', label: '商品', children: value.spuName ?? value.spuId },
          {
            key: 'status',
            label: '启停状态',
            children: value.status === 0 ? '开启' : '关闭',
          },
          {
            key: 'lifecycle',
            label: '生命周期',
            children: <ActivityLifecycleTag row={value} />,
          },
          { key: 'start', label: '开始时间', children: value.startTime },
          { key: 'end', label: '结束时间', children: value.endTime },
        ]}
      />
      <AdminDetailSection
        title="成团与限购规则"
        items={[
          { key: 'size', label: '成团人数', children: value.userSize },
          { key: 'virtual', label: '虚拟成团', children: value.virtualGroup ? '是' : '否' },
          { key: 'duration', label: '拼团时限', children: `${value.limitDuration} 小时` },
          { key: 'total-limit', label: '总限购数量', children: value.totalLimitCount },
          { key: 'single-limit', label: '单次限购数量', children: value.singleLimitCount },
        ]}
      />
      <AdminDetailSection title="SKU拼团规则">
        <Table
          size="small"
          scroll={{ x: 'max-content' }}
          rowKey="skuId"
          pagination={false}
          dataSource={value.products}
          columns={[
            { title: 'SKU编号', dataIndex: 'skuId' },
            { title: '拼团价（元）', dataIndex: 'combinationPrice' },
          ]}
        />
      </AdminDetailSection>
    </>
  );
}
