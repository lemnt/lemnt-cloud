import { AdminProTable } from '@/shared/components/AdminProTable';
import { Alert, Button, Spin } from 'antd';
import { useQuery } from '@tanstack/react-query';
import type { ProColumns } from '@ant-design/pro-components';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuDetail } from '../api/catalogApi';
import { catalogKeys } from '../hooks/catalogKeys';
import { shelfStatusEnum } from '../constants';
import type { Sku, Spu } from '../types';

/** 详情与单行展开共用 SKU 表；列表预览不额外展示成本和佣金。 */
export function SpuSkuTable({
  spu,
  compact = false,
  loading = false,
}: {
  spu: Spu;
  compact?: boolean;
  loading?: boolean;
}) {
  const columns: ProColumns<Sku>[] = [
    { title: 'SKU 编码', dataIndex: 'code' },
    { title: '名称', dataIndex: 'name' },
    {
      title: '规格',
      renderText: (_, row) =>
        row.specs
          .map((property) => `${property.specName}：${property.specValueName}`)
          .join(' / ') || '无规格',
    },
    { title: '价格（元）', dataIndex: 'price' },
    { title: '划线价（元）', dataIndex: 'marketPrice' },
    { title: '成本价（元）', dataIndex: 'costPrice' },
    { title: '条码', dataIndex: 'barCode' },
    ...(spu.subCommissionType
      ? [
          {
            title: '一级每件佣金（元）',
            dataIndex: 'firstBrokeragePrice',
            renderText: (value: unknown) => value ?? '0.00',
          },
          {
            title: '二级每件佣金（元）',
            dataIndex: 'secondBrokeragePrice',
            renderText: (value: unknown) => value ?? '0.00',
          },
        ]
      : []),
    { title: '可用库存', dataIndex: 'stock' },
    { title: '重量（千克）', dataIndex: 'weight' },
    { title: '体积（立方米）', dataIndex: 'volume' },
    { title: '状态', dataIndex: 'status', valueEnum: shelfStatusEnum },
  ];
  const preview = new Set(['code', 'stock', 'price', 'status']);
  return (
    <AdminProTable<Sku>
      fitContent
      rowKey="id"
      search={false}
      options={false}
      cardProps={false}
      loading={loading}
      dataSource={spu.skus}
      columns={
        compact
          ? columns.filter((c) => c.title === '规格' || preview.has(String(c.dataIndex)))
          : columns
      }
      pagination={false}
    />
  );
}

/** 只在展开并有权限时请求对应一条详情；折叠即卸载。 */
export function SpuSkuPreview({ id }: { id: string }) {
  const { can } = usePermission();
  const allowed = can('product:spu:list') && can('product:spu:query');
  const detail = useQuery({
    queryKey: catalogKeys.spu(id),
    queryFn: () => getSpuDetail(id),
    enabled: allowed,
  });
  if (!allowed) return null;
  if (detail.isError)
    return (
      <Alert
        type="error"
        title="规格读取失败"
        action={<Button onClick={() => detail.refetch()}>重试</Button>}
      />
    );
  if (!detail.data) return <Spin size="small" />;
  return (
    <div aria-label="商品规格预览">
      <SpuSkuTable spu={detail.data} compact loading={detail.isFetching} />
    </div>
  );
}
