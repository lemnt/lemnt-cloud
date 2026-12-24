import { Descriptions, Table } from 'antd';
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
    <>
      <Descriptions
        column={1}
        items={[
          { key: 'name', label: '名称', children: value.name },
          { key: 'spu', label: '商品', children: value.spuName ?? value.spuId },
          { key: 'status', label: '状态', children: value.status === 0 ? '开启' : '关闭' },
          { key: 'time', label: '活动时间', children: `${value.startTime} 至 ${value.endTime}` },
          { key: 'config', label: '秒杀时段', children: names || '—' },
          {
            key: 'limit',
            label: '限购',
            children: `总 ${value.totalLimitCount}，单次 ${value.singleLimitCount}`,
          },
          { key: 'stock', label: '库存', children: `${value.stock}/${value.totalStock}` },
          { key: 'remark', label: '备注', children: value.remark || '—' },
        ]}
      />
      <Table
        rowKey="skuId"
        pagination={false}
        dataSource={value.products}
        columns={[
          { title: 'SKU编号', dataIndex: 'skuId' },
          { title: '秒杀价（元）', dataIndex: 'seckillPrice' },
          { title: '剩余库存', dataIndex: 'stock' },
        ]}
      />
    </>
  );
}
