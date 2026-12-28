import { BusinessTable as Table } from '@/shared/components/BusinessTable';
import { Tag } from 'antd';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { PointActivity } from '../types';

export function PointActivityDetails({ value }: { value: PointActivity }) {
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
                  { key: 'spu', label: '商品', children: value.spuName ?? value.spuId },
                  {
                    key: 'status',
                    label: '状态',
                    children: (
                      <Tag color={value.status === 0 ? 'green' : undefined}>
                        {value.status === 0 ? '开启' : '关闭'}
                      </Tag>
                    ),
                  },
                  { key: 'point', label: '最低积分', children: value.point },
                  { key: 'price', label: '最低补差', children: value.price },
                  { key: 'stock', label: '库存', children: `${value.stock}/${value.totalStock}` },
                  { key: 'sort', label: '排序', children: value.sort },
                  { key: 'remark', label: '备注', span: 'filled', children: value.remark },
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
              <AdminDetailSection title="SKU兑换规则">
                <Table
                  size="small"
                  rowKey="skuId"
                  pagination={false}
                  dataSource={value.products}
                  columns={[
                    { title: 'SKU编号', dataIndex: 'skuId' },
                    { title: '可兑换次数', dataIndex: 'exchangeCount' },
                    { title: '所需积分', dataIndex: 'point' },
                    { title: '补差金额', dataIndex: 'price' },
                    { title: '库存', dataIndex: 'stock' },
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
