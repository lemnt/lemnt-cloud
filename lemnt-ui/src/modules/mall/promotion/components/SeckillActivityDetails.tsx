import { ActivityLifecycleTag } from './activityListPresentation';
import { Table } from 'antd';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { SeckillActivity, SeckillConfig } from '../types';

/** 秒杀活动只读详情，时段编号回填为名称。 */
export function SeckillActivityDetails({
  value,
  configs,
}: {
  value: SeckillActivity;
  configs: SeckillConfig[];
}) {
  const names = value.configIds
    .map((id) => configs.find((row) => row.id === id)?.name ?? id)
    .join('、');
  return (
    <AdminDetailTabs
      defaultActiveKey="view-0"
      items={[
        {
          key: 'view-0',
          label: '活动概况',
          forceRender: true,
          children: (
            <AdminDetailStack>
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
                    children: <ActivityLifecycleTag row={value} seckill />,
                  },
                  { key: 'start', label: '开始时间', children: value.startTime },
                  { key: 'end', label: '结束时间', children: value.endTime },
                  { key: 'remark', label: '备注', span: 'filled', children: value.remark },
                ]}
              />
              <AdminDetailSection
                title="时段与限购"
                items={[
                  { key: 'config', label: '秒杀时段', children: names, span: 'filled' },
                  { key: 'total-limit', label: '总限购数量', children: value.totalLimitCount },
                  { key: 'single-limit', label: '单次限购数量', children: value.singleLimitCount },
                  { key: 'stock', label: '库存', children: `${value.stock}/${value.totalStock}` },
                  { key: 'sort', label: '排序', children: value.sort },
                ]}
              />
            </AdminDetailStack>
          ),
        },
        {
          key: 'view-1',
          label: 'SKU 规则',
          forceRender: true,
          children: (
            <AdminDetailStack>
              <AdminDetailSection title="SKU秒杀规则">
                <Table
                  size="small"
                  scroll={{ x: 'max-content' }}
                  rowKey="skuId"
                  pagination={false}
                  dataSource={value.products}
                  columns={[
                    { title: 'SKU编号', dataIndex: 'skuId' },
                    { title: '秒杀价（元）', dataIndex: 'seckillPrice' },
                    { title: '剩余库存', dataIndex: 'stock' },
                  ]}
                />
              </AdminDetailSection>
            </AdminDetailStack>
          ),
        },
      ]}
    />
  );
}
