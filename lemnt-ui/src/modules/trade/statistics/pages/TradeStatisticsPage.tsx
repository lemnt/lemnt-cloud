import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  Row,
  Space,
  Statistic,
  Table,
} from 'antd';
import {
  getTradeComparison,
  getTradeDays,
  getTradeSummary,
  type StatisticsRange,
} from '../api/statisticsApi';

/** 金额已由后端格式化为两位小数字符串，此处只加千分位，不做数值换算。 */
function amount(value: string): string {
  const [int, decimal = '00'] = value.split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimal}`;
}

function growthText(value: number | null): string {
  if (value === null) return '上期无数据';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value}%`;
}

/** 交易统计页：区间汇总、环比与按日明细。已支付含已退款订单，退款金额单独列示。 */
export default function TradeStatisticsPage() {
  const [range, setRange] = useState<StatisticsRange>();
  const enabled = !!range;
  const summary = useQuery({
    queryKey: ['trade', 'statistics', 'summary', range],
    queryFn: () => getTradeSummary(range!),
    enabled,
  });
  const comparison = useQuery({
    queryKey: ['trade', 'statistics', 'comparison', range],
    queryFn: () => getTradeComparison(range!),
    enabled,
  });
  const days = useQuery({
    queryKey: ['trade', 'statistics', 'days', range],
    queryFn: () => getTradeDays(range!),
    enabled,
  });
  const error = summary.error ?? comparison.error ?? days.error;

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Form<StatisticsRange> layout="inline" onFinish={setRange}>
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
          title="交易统计读取失败"
          description={String(error)}
          action={
            <Button
              onClick={() =>
                void Promise.all([summary.refetch(), comparison.refetch(), days.refetch()])
              }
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
              <Statistic title="订单数" value={summary.data.orderCount} />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic title="已支付订单数" value={summary.data.paidOrderCount} />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic title="下单会员数" value={summary.data.buyerCount} />
            </Card>
          </Col>
          <Col span={6}>
            <Card size="small">
              <Statistic title="支付金额（元）" value={amount(summary.data.paidPrice)} />
            </Card>
          </Col>
        </Row>
      )}

      {summary.data && (
        <Card size="small" title="区间明细">
          <Descriptions
            column={2}
            size="small"
            items={[
              { key: '1', label: '订单应付总额（元）', children: amount(summary.data.orderPrice) },
              {
                key: '2',
                label: '商品优惠合计（元）',
                children: amount(summary.data.discountPrice),
              },
              { key: '3', label: '实收运费（元）', children: amount(summary.data.deliveryPrice) },
              { key: '4', label: '改价合计（元）', children: amount(summary.data.adjustmentPrice) },
              { key: '5', label: '使用积分', children: summary.data.usePoint },
              { key: '6', label: '赠送积分', children: summary.data.givePoint },
              { key: '7', label: '退款笔数', children: summary.data.refundCount },
              { key: '8', label: '退款金额（元）', children: amount(summary.data.refundPrice) },
            ]}
          />
        </Card>
      )}

      {comparison.data && (
        <Card size="small" title="环比上一等长区间">
          <Row gutter={16}>
            <Col span={12}>
              <Statistic
                title="新增订单环比"
                value={growthText(comparison.data.orderCountGrowth)}
              />
            </Col>
            <Col span={12}>
              <Statistic title="支付金额环比" value={growthText(comparison.data.paidPriceGrowth)} />
            </Col>
          </Row>
          <Descriptions
            column={2}
            size="small"
            style={{ marginTop: 16 }}
            items={[
              {
                key: 'p1',
                label: '上期订单数',
                children: comparison.data.previous.orderCount,
              },
              {
                key: 'p2',
                label: '上期支付金额（元）',
                children: amount(comparison.data.previous.paidPrice),
              },
            ]}
          />
        </Card>
      )}

      {days.data && (
        <Table
          size="small"
          title={() => '按日明细'}
          rowKey="day"
          loading={days.isLoading}
          dataSource={days.data}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          columns={[
            { title: '日期', dataIndex: 'day' },
            { title: '订单数', dataIndex: 'orderCount', align: 'right' },
            { title: '已支付订单数', dataIndex: 'paidOrderCount', align: 'right' },
            {
              title: '订单金额（元）',
              dataIndex: 'orderPrice',
              align: 'right',
              render: amount,
            },
            {
              title: '支付金额（元）',
              dataIndex: 'paidPrice',
              align: 'right',
              render: amount,
            },
            {
              title: '退款金额（元）',
              dataIndex: 'refundPrice',
              align: 'right',
              render: amount,
            },
          ]}
        />
      )}
    </Space>
  );
}
