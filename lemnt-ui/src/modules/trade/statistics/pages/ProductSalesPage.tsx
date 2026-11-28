import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Col, Form, Input, Radio, Row, Space, Statistic, Table } from 'antd';
import {
  getProductSalesDays,
  getProductSalesRank,
  getProductSalesSummary,
  type StatisticsRange,
} from '../api/statisticsApi';

/** 金额保持后端两位小数字符串，仅插入千分位，不做数值换算。 */
function amount(value: string): string {
  const [int, decimal = '00'] = value.split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimal}`;
}

/** 商品销售统计页。销售事实在交易上下文，接口路径为 /trade/admin/statistics/products/*。 */
export default function ProductSalesPage() {
  const [range, setRange] = useState<StatisticsRange>();
  const [sort, setSort] = useState<'QUANTITY' | 'AMOUNT'>('QUANTITY');
  const [page, setPage] = useState({ pageNum: 1, pageSize: 20 });
  const enabled = !!range;

  const summary = useQuery({
    queryKey: ['product', 'sales', 'summary', range],
    queryFn: () => getProductSalesSummary(range!),
    enabled,
  });
  const days = useQuery({
    queryKey: ['product', 'sales', 'days', range],
    queryFn: () => getProductSalesDays(range!),
    enabled,
  });
  const rank = useQuery({
    queryKey: ['product', 'sales', 'rank', range, sort, page],
    queryFn: () => getProductSalesRank(range!, sort, page.pageNum, page.pageSize),
    enabled,
  });
  const error = summary.error ?? days.error ?? rank.error;

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Form<StatisticsRange>
        layout="inline"
        onFinish={(values) => {
          setRange(values);
          setPage({ ...page, pageNum: 1 });
        }}
      >
        <Form.Item
          label="开始日期"
          name="from"
          rules={[{ required: true, message: '请选择开始日期' }]}
        >
          <Input type="date" />
        </Form.Item>
        <Form.Item
          label="结束日期"
          name="to"
          rules={[{ required: true, message: '请选择结束日期' }]}
        >
          <Input type="date" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={summary.isFetching}>
          查询
        </Button>
      </Form>

      {error && (
        <Alert
          type="error"
          title="商品销售统计读取失败"
          description={String(error)}
          action={
            <Button
              onClick={() => void Promise.all([summary.refetch(), days.refetch(), rank.refetch()])}
            >
              重试
            </Button>
          }
        />
      )}

      {summary.data && (
        <Row gutter={16}>
          <Col span={6}>
            <Card size="small">
              <Statistic title="在售出单SPU数" value={summary.data.spuCount} />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic title="售出SKU数" value={summary.data.skuCount} />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic title="已售件数" value={summary.data.saleQuantity} />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic title="销售额（元）" value={amount(summary.data.saleAmount)} />
            </Card>
          </Col>
        </Row>
      )}

      {days.data && (
        <Table
          size="small"
          title={() => '按日销售'}
          rowKey="day"
          loading={days.isLoading}
          dataSource={days.data}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          columns={[
            { title: '日期', dataIndex: 'day' },
            { title: '订单数', dataIndex: 'orderCount', align: 'right' },
            { title: '已售件数', dataIndex: 'saleQuantity', align: 'right' },
            {
              title: '销售额（元）',
              dataIndex: 'saleAmount',
              align: 'right',
              render: amount,
            },
            { title: '退货件数', dataIndex: 'refundQuantity', align: 'right' },
          ]}
        />
      )}

      <Table
        size="small"
        title={() => (
          <Space>
            <span>销售排行</span>
            <Radio.Group
              size="small"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as 'QUANTITY' | 'AMOUNT');
                setPage({ ...page, pageNum: 1 });
              }}
              options={[
                { label: '按销量', value: 'QUANTITY' },
                { label: '按销售额', value: 'AMOUNT' },
              ]}
              optionType="button"
            />
          </Space>
        )}
        rowKey="spuId"
        loading={rank.isLoading}
        dataSource={rank.data?.rows ?? []}
        pagination={{
          current: page.pageNum,
          pageSize: page.pageSize,
          total: rank.data?.total ?? 0,
          showSizeChanger: false,
          onChange: (pageNum) => setPage({ ...page, pageNum }),
        }}
        columns={[
          { title: 'SPU编号', dataIndex: 'spuId', align: 'right' },
          { title: '商品名称', dataIndex: 'spuName' },
          { title: '已售件数', dataIndex: 'saleQuantity', align: 'right' },
          {
            title: '销售额（元）',
            dataIndex: 'saleAmount',
            align: 'right',
            render: amount,
          },
          { title: '涉及订单数', dataIndex: 'orderCount', align: 'right' },
        ]}
      />
    </Space>
  );
}
