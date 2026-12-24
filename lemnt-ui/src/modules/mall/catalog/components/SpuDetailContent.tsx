import { AdminProTable } from '@/shared/components/AdminProTable';
import { ProDescriptions, type ProColumns } from '@ant-design/pro-components';
import { Alert, Button, Card, Empty, Image } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuDetail } from '../api/catalogApi';
import { catalogKeys } from '../hooks/catalogKeys';
import { shelfStatusEnum, spuStatusEnum } from '../constants';
import ProductInteractionPanels from './ProductInteractionPanels';
import type { Sku } from '../types';

export function SpuDetailContent({ id, onEdit }: { id: string; onEdit: () => void }) {
  const { can } = usePermission();
  const query = useQuery({
    queryKey: catalogKeys.spu(id),
    queryFn: () => getSpuDetail(id),
    enabled: Boolean(id) && can('product:spu:query'),
  });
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
    ...(query.data?.subCommissionType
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
  return (
    <Card
      title="商品与 SKU 详情"
      extra={
        can('product:spu:edit') && query.data && query.data.status !== 'RECYCLED' ? (
          <Button onClick={onEdit}>编辑商品及 SKU 库存</Button>
        ) : undefined
      }
    >
      {query.isError && (
        <Alert
          type="error"
          title="详情读取失败"
          description={String(query.error)}
          action={<Button onClick={() => query.refetch()}>重试</Button>}
        />
      )}
      {query.data ? (
        <>
          <ProDescriptions
            column={2}
            dataSource={query.data}
            columns={[
              { title: 'SPU 编码', dataIndex: 'code' },
              { title: '名称', dataIndex: 'name' },
              { title: '关键字', dataIndex: 'keyword' },
              { title: '简介', dataIndex: 'introduction' },
              { title: '排序', dataIndex: 'sort' },
              { title: '每个订单行赠送积分', dataIndex: 'giveIntegral' },
              {
                title: '分佣方式',
                render: (_, row) => (row.subCommissionType ? 'SKU 固定' : '全局比例'),
              },
              { title: '分类编号', dataIndex: 'categoryId' },
              { title: '品牌编号', dataIndex: 'brandId' },
              { title: '运费模板', dataIndex: 'deliveryTemplateId' },
              { title: '状态', dataIndex: 'status', valueEnum: spuStatusEnum },
            ]}
          />
          <Image.PreviewGroup>
            {query.data.image && <Image src={query.data.image} alt="商品主图" width={100} />}
            {query.data.sliderPicUrls.map((url, index) => (
              <Image key={`${index}-${url}`} src={url} alt={`商品轮播图${index + 1}`} width={100} />
            ))}
          </Image.PreviewGroup>
          <ProductInteractionPanels spuId={query.data.id} />
          <AdminProTable<Sku>
            headerTitle="SKU 与库存"
            rowKey="id"
            search={false}
            options={false}
            loading={query.isFetching}
            dataSource={query.data.skus}
            columns={columns}
            pagination={false}
            scroll={{ x: 850 }}
          />
        </>
      ) : (
        <Empty description={query.isFetching ? '加载中…' : '暂无详情'} />
      )}
    </Card>
  );
}
