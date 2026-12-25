import { ActivityLifecycleTag } from './activityListPresentation';
import { Table } from 'antd';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import type { RewardActivity, DiscountActivity } from '../types';

export function ActivityDetails({ value }: { value: RewardActivity | DiscountActivity }) {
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
                title="基本信息"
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
                  { key: 'remark', label: '备注', span: 'filled', children: value.remark },
                ]}
              />
            </AdminDetailStack>
          ),
        },
        {
          key: 'view-1',
          label: '优惠规则',
          forceRender: true,
          children: (
            <AdminDetailStack>
              {'rules' in value ? (
                <>
                  <AdminDetailSection
                    title="适用范围"
                    items={[
                      {
                        key: 'scope',
                        label: '适用范围',
                        children:
                          value.productScope === 'ALL'
                            ? '全部商品'
                            : value.productScope === 'SPU_IDS'
                              ? '指定商品'
                              : '指定分类',
                      },
                      {
                        key: 'condition',
                        label: '优惠条件',
                        children: value.conditionType === 'PRICE' ? '满金额' : '满件数',
                      },
                      ...(value.productScope !== 'ALL'
                        ? [
                            {
                              key: 'scope-values',
                              label: '适用编号',
                              children: value.productScopeValues.join('、'),
                              span: 'filled' as const,
                            },
                          ]
                        : []),
                    ]}
                  />
                  <AdminDetailSection title="满减规则">
                    <Table
                      size="small"
                      scroll={{ x: 'max-content' }}
                      rowKey={(_, index) => String(index)}
                      pagination={false}
                      dataSource={value.rules}
                      columns={[
                        {
                          title:
                            value.conditionType === 'PRICE' ? '优惠门槛（元）' : '优惠门槛（件）',
                          dataIndex: 'limit',
                        },
                        { title: '减免金额（元）', dataIndex: 'discountPrice' },
                        { title: '包邮', render: (_, rule) => (rule.freeDelivery ? '是' : '否') },
                        { title: '赠送积分', render: (_, rule) => rule.point ?? '—' },
                        {
                          title: '赠送优惠券',
                          render: (_, rule) =>
                            Object.entries(rule.giveCouponTemplateCounts ?? {})
                              .map(([id, count]) => `${id}×${count}`)
                              .join('、') || '—',
                        },
                      ]}
                    />
                  </AdminDetailSection>
                </>
              ) : (
                <AdminDetailSection title="商品折扣规则">
                  <Table
                    size="small"
                    scroll={{ x: 'max-content' }}
                    rowKey="skuId"
                    pagination={false}
                    dataSource={value.products}
                    columns={[
                      { title: '商品编号', dataIndex: 'spuId' },
                      { title: 'SKU编号', dataIndex: 'skuId' },
                      {
                        title: '优惠',
                        render: (_, row) =>
                          row.discountType === 'PRICE'
                            ? `每件减 ${row.discountPrice} 元`
                            : row.discountPercent == null
                              ? '折扣未记录'
                              : `${row.discountPercent / 1000} 折`,
                      },
                    ]}
                  />
                </AdminDetailSection>
              )}
            </AdminDetailStack>
          ),
        },
      ]}
    />
  );
}
