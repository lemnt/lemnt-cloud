import { Table, Tag } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { PointActivity } from '../types';

export function PointActivityDetails({ value }: { value: PointActivity }) {
  return (
    <>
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
      <AdminDetailSection title="SKU兑换规则">
        <Table
          size="small"
          scroll={{ x: 'max-content' }}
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
    </>
  );
}
