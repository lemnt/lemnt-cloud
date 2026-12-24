import { CloseOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Grid,
  Space,
  Spin,
  Timeline,
  Typography,
} from 'antd';
import { AdminEntityCell } from '@/shared/components/AdminEntityCell';
import { AdminStateTag } from '@/shared/components/AdminStateTag';
import { usePermission } from '@/shared/hooks/usePermission';
import { checkoutStatusEnum } from '@/modules/mall/checkout/constants';
import { getOrder, getOrderLogs } from '../api/fulfillmentApi';
import { canShip, fulfillmentKeys } from '../constants';
import type { OrderSummary } from '../types';
import styles from '../fulfillment.module.css';

export function OrderQuickPanel({
  order,
  onClose,
  onDetail,
  onShip,
}: {
  order: OrderSummary;
  onClose: () => void;
  onDetail: () => void;
  onShip: (orderNo: string) => void;
}) {
  const { can } = usePermission();
  const screens = Grid.useBreakpoint();
  const allowed = can('trade:fulfillment:list') && can('trade:fulfillment:query');
  const detail = useQuery({
    queryKey: fulfillmentKeys.detail(order.orderNo),
    queryFn: () => getOrder(order.orderNo),
    enabled: allowed,
    gcTime: 0,
  });
  const logs = useQuery({
    queryKey: [...fulfillmentKeys.detail(order.orderNo), 'quick-logs'],
    queryFn: () => getOrderLogs(order.orderNo),
    enabled: allowed && detail.isSuccess,
    gcTime: 0,
  });
  if (!allowed) return null;
  const current = detail.isError ? undefined : detail.data;
  const body = (
    <div className={styles.quickBody}>
      <div>
        <Typography.Title level={5} className={styles.quickNumber}>
          {order.orderNo}
        </Typography.Title>
        <Typography.Text type="secondary">{order.createTime}</Typography.Text>
      </div>
      {detail.isError && (
        <Alert
          type="error"
          title="订单详情读取失败"
          action={<Button onClick={() => detail.refetch()}>重试</Button>}
        />
      )}
      <div className={styles.quickSummary}>
        <AdminStateTag
          tone={(current?.status ?? order.status) === 'PAID' ? 'warning' : 'processing'}
        >
          {checkoutStatusEnum[current?.status ?? order.status].text}
        </AdminStateTag>
        <Typography.Text strong>¥ {current?.totalAmount ?? order.totalAmount}</Typography.Text>
      </div>
      {current ? (
        <>
          <Descriptions
            size="small"
            column={1}
            items={[
              { key: 'member', label: '会员编号', children: current.memberId },
              {
                key: 'inventory',
                label: '库存确认',
                children: current.inventoryConfirmed ? '完成' : '未完成',
              },
              { key: 'refund', label: '待处理售后', children: current.activeRefund ? '有' : '无' },
              {
                key: 'shipping',
                label: '物流',
                children: current.shipment ? current.shipment.trackingNo : '未发货',
              },
            ]}
          />
          <div className={styles.quickDivider}>
            <Typography.Text strong>订单商品</Typography.Text>
            {current.items.length ? (
              current.items.slice(0, 5).map((item, index) => (
                <div
                  className={styles.quickItem}
                  key={item.orderItemId ?? `${item.productId}:${index}`}
                >
                  <AdminEntityCell
                    compact
                    title={item.spuName || item.productName}
                    description={`${item.productCode} · × ${item.quantity}`}
                    image={item.picUrl ?? null}
                  />
                  <Typography.Text strong>¥{item.lineAmount}</Typography.Text>
                </div>
              ))
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无商品明细" />
            )}
            {current.items.length > 5 && (
              <Typography.Text type="secondary">其余商品请查看完整详情</Typography.Text>
            )}
          </div>
          <div className={styles.quickDivider}>
            <Typography.Text strong>处理进度</Typography.Text>
            <Spin spinning={logs.isLoading}>
              {logs.isError ? (
                <Alert
                  type="warning"
                  title="操作日志读取失败"
                  action={<Button onClick={() => logs.refetch()}>重试</Button>}
                />
              ) : logs.data?.length ? (
                <Timeline
                  items={logs.data.slice(0, 5).map((log) => ({
                    children: (
                      <>
                        <div>{log.content || '订单状态变更'}</div>
                        <Typography.Text type="secondary">{log.createTime}</Typography.Text>
                      </>
                    ),
                  }))}
                />
              ) : (
                <Typography.Text type="secondary">暂无已记录的处理进度</Typography.Text>
              )}
            </Spin>
          </div>
        </>
      ) : detail.isLoading ? (
        <Spin />
      ) : null}
      <Space wrap className={styles.quickFooter}>
        <Button onClick={onDetail}>完整详情</Button>
        {can('trade:fulfillment:ship') && current && canShip(current) && !detail.isFetching && (
          <Button type="primary" onClick={() => onShip(current.orderNo)}>
            登记发货
          </Button>
        )}
      </Space>
    </div>
  );
  return screens.lg === false ? (
    <Drawer open title="订单快捷查看" onClose={onClose} size="default">
      {body}
    </Drawer>
  ) : (
    <Card
      size="small"
      className={styles.quickPanel}
      title="订单快捷查看"
      extra={
        <Button type="text" aria-label="关闭快捷查看" icon={<CloseOutlined />} onClick={onClose} />
      }
    >
      {body}
    </Card>
  );
}
