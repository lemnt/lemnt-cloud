import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Col, Descriptions, Form, Input, Row, Space, Statistic } from 'antd';
import { getPaySummary, type StatisticsRange } from '../api/statisticsApi';

/** 金额保持后端两位小数字符串，仅插入千分位。 */
function amount(value: string): string {
  const [int, decimal = '00'] = value.split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimal}`;
}

/** 支付概览页。支付与退款按创建时间归期，钱包三项为全量快照。 */
export default function PayStatisticsPage() {
  const [range, setRange] = useState<StatisticsRange>();
  const stats = useQuery({
    queryKey: ['pay', 'statistics', range],
    queryFn: () => getPaySummary(range!),
    enabled: !!range,
  });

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
        <Button type="primary" htmlType="submit" loading={stats.isFetching}>
          查询
        </Button>
      </Form>

      {stats.isError && (
        <Alert
          type="error"
          title="支付概览读取失败"
          description={String(stats.error)}
          action={<Button onClick={() => void stats.refetch()}>重试</Button>}
        />
      )}

      {stats.data && (
        <>
          <Row gutter={16}>
            <Col span={6}>
              <Card size="small">
                <Statistic title="支付成功笔数" value={stats.data.payCount} />
              </Card>
            </Col>
            <Col span={6}>
              <Card size="small">
                <Statistic title="支付金额（元）" value={amount(stats.data.payAmount)} />
              </Card>
            </Col>
            <Col span={6}>
              <Card size="small">
                <Statistic title="退款成功笔数" value={stats.data.refundCount} />
              </Card>
            </Col>
            <Col span={6}>
              <Card size="small">
                <Statistic title="退款金额（元）" value={amount(stats.data.refundAmount)} />
              </Card>
            </Col>
          </Row>
          <Card size="small" title="钱包全量快照（不随区间变化）">
            <Descriptions
              column={3}
              size="small"
              items={[
                { key: 'b', label: '余额合计（元）', children: amount(stats.data.walletBalance) },
                { key: 'r', label: '累计充值（元）', children: amount(stats.data.walletRecharge) },
                { key: 'e', label: '累计净消费（元）', children: amount(stats.data.walletExpense) },
              ]}
            />
          </Card>
        </>
      )}
    </Space>
  );
}
