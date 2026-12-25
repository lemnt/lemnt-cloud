import { ActivityLifecycleTag } from './activityListPresentation';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { BargainActivity } from '../types';

export function BargainActivityDetails({ value }: { value: BargainActivity }) {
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
                title="商品与规格"
                items={[
                  { key: 'spu', label: '商品', children: value.spuName ?? value.spuId },
                  { key: 'sku', label: 'SKU', children: value.skuId },
                  {
                    key: 'sku-price',
                    label: 'SKU原价',
                    children: value.skuPrice == null ? '—' : `${value.skuPrice} 元`,
                  },
                ]}
              />
            </AdminDetailStack>
          ),
        },
        {
          key: 'view-1',
          label: '砍价规则',
          forceRender: true,
          children: (
            <AdminDetailStack>
              <AdminDetailSection
                title="砍价、助力与库存规则"
                items={[
                  {
                    key: 'price',
                    label: '价格',
                    children: `${value.bargainFirstPrice} 元起，底价 ${value.bargainMinPrice} 元`,
                  },
                  {
                    key: 'random',
                    label: '单次砍价',
                    children: `${value.randomMinPrice} - ${value.randomMaxPrice} 元`,
                  },
                  { key: 'stock', label: '库存', children: `${value.stock}/${value.totalStock}` },
                  {
                    key: 'help',
                    label: '助力规则',
                    children: `达到底价或累计 ${value.helpMaxCount} 人即成功。每位会员在本活动最多助力 ${value.bargainCount} 次，同一记录仅一次`,
                  },
                  { key: 'limit', label: '总限购数量', children: value.totalLimitCount },
                  { key: 'success', label: '成功人数', children: value.successCount },
                ]}
              />
            </AdminDetailStack>
          ),
        },
      ]}
    />
  );
}
