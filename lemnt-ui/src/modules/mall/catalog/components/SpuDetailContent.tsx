import DOMPurify from 'dompurify';
import editorStyles from './spuEditor.module.css';
import { SpuSkuTable } from './SpuSkuTable';
import { ProDescriptions } from '@ant-design/pro-components';
import { Alert, Button, Empty, Image, Space } from 'antd';
import { AdminDetailSection } from '@/shared/components/AdminDetailSection';
import { AdminDetailStack, AdminDetailTabs } from '@/shared/components/AdminDetailTabs';
import { useAdminDetailTab } from '@/shared/hooks/useAdminDetailTab';
import { useQuery } from '@tanstack/react-query';
import { usePermission } from '@/shared/hooks/usePermission';
import { getSpuDetail } from '../api/catalogApi';
import { catalogKeys } from '../hooks/catalogKeys';
import { spuStatusEnum } from '../constants';
import ProductInteractionPanels from './ProductInteractionPanels';

export function SpuDetailContent({ id, onEdit }: { id: string; onEdit: () => void }) {
  const { can } = usePermission();
  const hasInteractions = can('product:favorite:list') || can('product:browse-history:list');
  const tabs = useAdminDetailTab(
    ['basic', 'sku', 'media', ...(hasInteractions ? ['interactions'] : [])],
    'basic',
  );
  const query = useQuery({
    queryKey: catalogKeys.spu(id),
    queryFn: () => getSpuDetail(id),
    enabled: Boolean(id) && can('product:spu:query'),
  });
  if (query.isError) {
    return (
      <Alert
        type="error"
        title="详情读取失败"
        description={String(query.error)}
        action={<Button onClick={() => query.refetch()}>重试</Button>}
      />
    );
  }
  const value = query.data;
  if (!value) return <Empty description={query.isFetching ? '加载中…' : '暂无详情'} />;
  return (
    <AdminDetailStack>
      <AdminDetailSection
        title={value.name}
        extra={
          can('product:spu:edit') && value.status !== 'RECYCLED' ? (
            <Button type="primary" onClick={onEdit}>
              编辑商品
            </Button>
          ) : undefined
        }
        items={[
          { key: 'code', label: '商品编码', children: value.code },
          { key: 'state', label: '状态', children: spuStatusEnum[value.status].text },
          { key: 'price', label: '最低售价（元）', children: value.price },
          { key: 'stock', label: '可用库存', children: value.stock },
          { key: 'sales', label: '实际净销量', children: value.salesCount },
          { key: 'created', label: '创建时间', children: value.createTime },
        ]}
      />
      <AdminDetailTabs
        key={value.id}
        {...tabs}
        items={[
          {
            key: 'basic',
            label: '基本信息',
            children: (
              <AdminDetailSection title="基础与配送信息">
                <ProDescriptions
                  column={{ xs: 1, sm: 1, md: 2, xl: 3 }}
                  dataSource={value}
                  columns={[
                    { title: '关键字', dataIndex: 'keyword' },
                    { title: '简介', dataIndex: 'introduction' },
                    { title: '排序', dataIndex: 'sort' },
                    { title: '每个订单行赠送积分', dataIndex: 'giveIntegral' },
                    {
                      title: '分佣方式',
                      render: (_, row) =>
                        row.subCommissionType == null
                          ? '未记录'
                          : row.subCommissionType
                            ? 'SKU 固定'
                            : '全局比例',
                    },
                    { title: '分类编号', dataIndex: 'categoryId' },
                    { title: '品牌编号', dataIndex: 'brandId' },
                    { title: '运费模板', dataIndex: 'deliveryTemplateId' },
                  ]}
                />
              </AdminDetailSection>
            ),
          },
          {
            key: 'sku',
            label: '规格库存',
            children: (
              <AdminDetailSection title="SKU 明细">
                <SpuSkuTable spu={value} loading={query.isFetching} />
              </AdminDetailSection>
            ),
          },
          {
            key: 'media',
            label: '商品详情',
            children: (
              <AdminDetailStack>
                {!!value.parameters?.length && (
                  <AdminDetailSection
                    title="商品参数"
                    items={value.parameters.map((p) => ({
                      key: p.name,
                      label: p.name,
                      children: p.value,
                    }))}
                  />
                )}
                <AdminDetailSection title="商品图片">
                  <Image.PreviewGroup>
                    <Space wrap>
                      {value.image && <Image src={value.image} alt="商品主图" width={100} />}
                      {value.sliderPicUrls.map((url, index) => (
                        <Image
                          key={`${index}-${url}`}
                          src={url}
                          alt={`商品轮播图${index + 1}`}
                          width={100}
                        />
                      ))}
                      {!value.image && !value.sliderPicUrls.length && (
                        <Empty description="未配置图片" />
                      )}
                    </Space>
                  </Image.PreviewGroup>
                </AdminDetailSection>
                <AdminDetailSection
                  title="商品描述"
                  items={[
                    {
                      key: 'description',
                      label: '详情描述',
                      children:
                        value.description && /<[a-z][^>]*>/i.test(value.description) ? (
                          <div
                            className={editorStyles.detail}
                            dangerouslySetInnerHTML={{
                              __html: DOMPurify.sanitize(value.description, {
                                ALLOWED_TAGS: [
                                  'p',
                                  'br',
                                  'img',
                                  'strong',
                                  'em',
                                  's',
                                  'u',
                                  'ol',
                                  'ul',
                                  'li',
                                  'h1',
                                  'h2',
                                  'h3',
                                  'blockquote',
                                  'a',
                                  'span',
                                ],
                                ALLOWED_ATTR: ['src', 'href', 'alt'],
                              }),
                            }}
                          />
                        ) : (
                          value.description
                        ),
                      span: 'filled',
                    },
                  ]}
                />
              </AdminDetailStack>
            ),
          },
          ...(hasInteractions
            ? [
                {
                  key: 'interactions',
                  label: '收藏与浏览',
                  children: (
                    <AdminDetailStack>
                      <ProductInteractionPanels spuId={value.id} />
                    </AdminDetailStack>
                  ),
                },
              ]
            : []),
        ]}
      />
    </AdminDetailStack>
  );
}
